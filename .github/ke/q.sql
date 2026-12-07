select data->>'artist' as artist, data->>'title' as title, coalesce(data->>'mbid','') as mbid, coalesce(data->>'srcUrl','') as src, (cover_path is not null) as cov
from public.records where data->>'artist' ilike 'dire straits%';
