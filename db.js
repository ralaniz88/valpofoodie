const db=supabase.createClient('https://ldnstnxrykqvnvotafml.supabase.co','sb_publishable_2Q8QIsTwZr7bndNZ4ACOCg_Uw06Jqow');
// Public city scope; the management portal remains regional for authorized administrators.
const foodieCity='valparaiso';
const foodieFrom=db.from.bind(db);
db.from=function(table){const q=foodieFrom(table);const isPortal=/\/management(?:\.html)?\/?$/.test(location.pathname);if(isPortal)return q;if(table==='restaurants'||table==='restaurant_suggestions'||table==='site_traffic'){const select=q.select.bind(q);q.select=(...args)=>select(...args).eq('city_slug',foodieCity);if(table!=='restaurants'){const insert=q.insert.bind(q);q.insert=(values,...args)=>insert(Array.isArray(values)?values.map(v=>({...v,city_slug:foodieCity})):{...values,city_slug:foodieCity},...args)}}return q};
