-- Run as owner after enabling pg_cron, before accepting any events.
select cron.schedule('kryssklart-search-expiry','17 * * * *','select search_stats.purge()');
