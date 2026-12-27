-- Additive migration. Apply once as the database owner.
create schema puzzle_import;
revoke all on schema puzzle_import from public, anon, authenticated, service_role;

create table puzzle_import.batches (
    batch_id text primary key check (batch_id ~ '^[0-9a-f]{64}$'),
    imported_at timestamptz not null default now(),
    withdrawn_at timestamptz,
    expected_rows integer not null check (expected_rows > 0),
    new_readings integer not null default 0
);

create table puzzle_import.documents (
    id bigint generated always as identity primary key,
    batch_id text not null references puzzle_import.batches,
    source_id text not null check (btrim(source_id) <> ''),
    edition text not null check (btrim(edition) <> ''),
    pdf_sha256 text not null check (pdf_sha256 ~ '^[0-9a-f]{64}$'),
    parser_version text not null check (btrim(parser_version) <> ''),
    skipped integer not null check (skipped >= 0),
    unique (batch_id, pdf_sha256)
);

create table puzzle_import.puzzles (
    id bigint generated always as identity primary key
);

create table puzzle_import.grids (
    id bigint generated always as identity primary key,
    document_id bigint not null references puzzle_import.documents,
    puzzle_id bigint not null references puzzle_import.puzzles,
    local_id text not null check (btrim(local_id) <> ''),
    fingerprint text not null check (fingerprint ~ '^[0-9a-f]{64}$'),
    unique (document_id, local_id)
);
create index grids_fingerprint on puzzle_import.grids(fingerprint);
create index grids_local on puzzle_import.grids(local_id);
create index grids_puzzle on puzzle_import.grids(puzzle_id);

-- Multiple readings of the same slot can coexist until a reviewer resolves them.
create table puzzle_import.observations (
    id bigint generated always as identity primary key,
    puzzle_id bigint not null references puzzle_import.puzzles,
    row_no integer not null check (row_no > 0),
    col_no integer not null check (col_no > 0),
    direction text not null check (direction in ('across', 'down')),
    normalized_clue text not null check (length(normalized_clue) between 1 and 500),
    answer text not null check (answer ~ '^[A-ZÅÄÖ?]{1,200}$'),
    unique (puzzle_id, row_no, col_no, direction, normalized_clue, answer)
);

create table puzzle_import.evidence (
    grid_id bigint not null references puzzle_import.grids,
    observation_id bigint not null references puzzle_import.observations,
    clue text not null check (btrim(clue) <> ''),
    trace jsonb not null check (jsonb_typeof(trace) = 'object'),
    primary key (grid_id, observation_id)
);
create index evidence_reading on puzzle_import.evidence(observation_id);

-- Append decisions separately. Newly ingested content cannot grant itself access.
create table puzzle_import.reviews (
    id bigint generated always as identity primary key,
    observation_id bigint not null references puzzle_import.observations,
    decision text not null check (decision in ('pending','verified','rejected')),
    reviewer text not null check (btrim(reviewer) <> ''),
    recorded_at timestamptz not null default now()
);
create index reviews_latest on puzzle_import.reviews(observation_id, id desc);

create table puzzle_import.permissions (
    id bigint generated always as identity primary key,
    document_id bigint not null references puzzle_import.documents,
    rights text not null check (rights in ('unknown','restricted','public_index')),
    basis text not null check (btrim(basis) <> ''),
    recorded_at timestamptz not null default now()
);
create index permissions_latest on puzzle_import.permissions(document_id, id desc);

-- Identity is the content of a validated batch, independent of the delivery filename.
create function puzzle_import.ingest(payload jsonb)
returns table (batch text, received integer, added integer, replay boolean)
language plpgsql security invoker set search_path = pg_catalog, puzzle_import as $$
declare
    doc jsonb;
    grid jsonb;
    doc_key bigint;
    grid_key bigint;
    puzzle_key bigint;
    candidates bigint[];
    inserted integer;
    linked integer;
    existing puzzle_import.batches;
begin
    -- Serialize identity resolution across simultaneous deliveries.
    perform pg_advisory_xact_lock(174321, 17);
    batch := encode(sha256(convert_to(payload::text,'UTF8')), 'hex');
    select * into existing from batches where batch_id = batch;
    if found then
        if existing.withdrawn_at is not null then
            raise exception 'Withdrawn batch requires explicit restoration';
        end if;
        return query select batch, existing.expected_rows, 0, true;
        return;
    end if;
    received := (payload->>'count')::int;
    added := 0;
    insert into batches(batch_id, expected_rows) values (batch, received);
    for doc in select value from jsonb_array_elements(payload->'documents') loop
        insert into documents(batch_id, source_id, edition, pdf_sha256, parser_version, skipped)
        values(batch, doc->>'source', doc->>'edition', doc->>'sha256', doc->>'parser',
               (doc->>'skipped')::int) returning id into doc_key;

        for grid in select value from jsonb_array_elements(doc->'grids') loop
            select array_agg(distinct g.puzzle_id) into candidates
            from grids g join documents d on d.id = g.document_id
            where (d.source_id = doc->>'source' and g.local_id = grid->>'local')
               or g.fingerprint = grid->>'fingerprint';
            if cardinality(candidates) > 1 then
                raise exception 'Conflicting puzzle identities require reconciliation';
            end if;
            puzzle_key := candidates[1];
            if puzzle_key is null then
                insert into puzzles default values returning id into puzzle_key;
            end if;
            insert into grids(document_id, puzzle_id, local_id, fingerprint)
            values(doc_key, puzzle_key, grid->>'local', grid->>'fingerprint')
            returning id into grid_key;

            -- Each compact row contains coordinates, direction, original text,
            -- normalized key, answer and the private extraction trace.
            insert into observations(puzzle_id, row_no, col_no, direction, normalized_clue, answer)
            select puzzle_key, (r->>0)::int, (r->>1)::int, r->>2, r->>4, r->>5
            from jsonb_array_elements(grid->'rows') r
            on conflict do nothing;
            get diagnostics inserted = row_count;
            added := added + inserted;

            insert into evidence(grid_id, observation_id, clue, trace)
            select grid_key, o.id, r->>3, r->6
            from jsonb_array_elements(grid->'rows') r
            join observations o on o.puzzle_id = puzzle_key and o.row_no = (r->>0)::int
                and o.col_no = (r->>1)::int and o.direction = r->>2
                and o.normalized_clue = r->>4 and o.answer = r->>5;
        end loop;
    end loop;
    select count(*) into linked from evidence e join grids g on g.id=e.grid_id
        join documents d on d.id=g.document_id where d.batch_id=batch;
    if linked <> received then
        raise exception 'Incomplete batch';
    end if;
    update batches set new_readings=added where batch_id=batch;
    return query select batch, received, added, false;
end;
$$;

create view puzzle_import.current_readings with (security_invoker = true) as
with latest_review as (
    select distinct on (observation_id) observation_id, decision
    from puzzle_import.reviews order by observation_id, id desc
), latest_rights as (
    select distinct on (document_id) document_id, rights
    from puzzle_import.permissions order by document_id, id desc
), active as (
    select e.observation_id, bool_or(coalesce(p.rights='public_index',false)) as permitted
    from puzzle_import.evidence e
    join puzzle_import.grids g on g.id=e.grid_id
    join puzzle_import.documents d on d.id=g.document_id
    join puzzle_import.batches b using(batch_id)
    left join latest_rights p on p.document_id=d.id
    where b.withdrawn_at is null
    group by e.observation_id
)
select o.*, a.permitted, coalesce(r.decision,'pending') as review,
    count(*) filter (where r.decision is distinct from 'rejected')
        over (partition by o.puzzle_id,o.row_no,o.col_no,o.direction) > 1 as conflict
from puzzle_import.observations o join active a on a.observation_id=o.id
left join latest_review r on r.observation_id=o.id;

create view puzzle_import.eligible_pairs with (security_invoker = true) as
select normalized_clue, answer, count(distinct puzzle_id) as puzzles
from puzzle_import.current_readings
where review='verified' and permitted and not conflict and answer ~ '^[A-ZÅÄÖ]{1,10}$'
group by normalized_clue, answer;

do $$
declare t text;
begin
    foreach t in array array['batches','documents','puzzles','grids','observations',
                              'evidence','reviews','permissions'] loop
        execute format('alter table puzzle_import.%I enable row level security', t);
    end loop;
end;
$$;
revoke all on all tables in schema puzzle_import from public, anon, authenticated, service_role;
revoke all on all sequences in schema puzzle_import from public, anon, authenticated, service_role;
revoke all on all functions in schema puzzle_import from public, anon, authenticated, service_role;
