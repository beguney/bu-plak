select row_number() over (order by data->>'artist', data->>'title') as n, data->>'artist' as artist, data->>'title' as title, data->>'year' as year, data->>'barcode' as barcode, data->>'catno' as catno,
 case when cover_path is null then '-' else 'storage' end as cp,
 coalesce(substring(data->>'coverUrl' from '^(https?://[^/]+|blob|data)'),'-') as curl,
 coalesce(data->>'hasCover','-') as hascov, coalesce(data->>'src', data->>'source','-') as src, updated_at::text as upd
from public.records where coalesce((data->>'want')::boolean,false)=false
 and user_id=(select user_id from public.records group by user_id order by count(*) desc limit 1);
