-- Remove pre-Markets legacy DELIVERY zones outside reach:city / reach:state so old hubs (e.g. NY/NJ) do not persist.
delete from zone
 where type = 'DELIVERY'
   and owner_id not like 'reach:%';
