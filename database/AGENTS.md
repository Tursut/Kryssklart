# Databasens arbetsregler

Läs [gemensamma regler](../AGENTS.md), [importguiden](README.md) och [testhandboken](../handbook/testing.md). För bearbetning av källor i denna mapp gäller även [insamlingsreglerna](../ingestion/AGENTS.md).

1. Kontrollera målmiljön innan du kör SQL. Utveckla mot en isolerad testdatabas. Använd aldrig produktionsanslutningar i exempel, PR-tester eller loggar.
2. `import.psql` skapar en ny databasstruktur från grunden. Separera framtida uppgraderingar av befintliga installationer från den första importen. Beskriv utgångsversion, ändring i ordning, kontroller och återställning i PR.
3. Bevara privat schema, RLS och minsta möjliga behörigheter. Prova åtkomst som klientroll. Webben ska bara behöva den publicerbara nyckeln och det publika sökanropet.
4. Vid nya orddata, kontrollera även urvalet, sorteringen, kontrollsummorna och gränsen för startposition. Datamängden förekommer i både `02-kontroll.sql` och `03-sok.sql`.
5. Vid ändring av format, visa ett exempel före och efter och samordna med webbansvarig. Befintliga webbläsare kan ha en äldre klient i cache. Prova båda versionerna före byte.

Logga dataversion och kontrollresultat. Lägg privata datafiler och säkerhetskopior utanför klonen. En godkänd kodändring ger ingen automatisk uppdatering av Supabase.
