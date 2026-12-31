
const fs=require('fs'),path=require('path');
const base="https://www.valpofoodie.com",db="https://ldnstnxrykqvnvotafml.supabase.co",key="sb_publishable_2Q8QIsTwZr7bndNZ4ACOCg_Uw06Jqow";
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const slug=s=>s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const safe=s=>{try{const u=new URL(s);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.href:undefined}catch{return undefined}};
const publicFields='name,description,cover_url,logo_url,phone,address,categories,menu_url,website,ordering_url,weekly_hours,hours,mobile_only,featured,closure_notice,holiday_hours';
const addressParts=address=>{
  if(!address)return undefined;
  const raw=String(address).trim();
  // Keep literal listed street information; separate city/state/ZIP only where present.
  const m=raw.match(/^(.+?),\s*([^,]+),\s*(?:IN|Indiana)(?:\s+(\d{5}(?:-\d{4})?))?\s*$/i);
  return {'@type':'PostalAddress',streetAddress:m?m[1]:raw,addressLocality:m?m[2].trim():undefined,addressRegion:'IN',postalCode:m?m[3]:undefined,addressCountry:'US'};
};
const days={Mon:'Monday',Tue:'Tuesday',Wed:'Wednesday',Thu:'Thursday',Fri:'Friday',Sat:'Saturday',Sun:'Sunday'};
const weekly=r=>Object.entries(r.weekly_hours||{}).flatMap(([d,ranges])=>days[d]&&Array.isArray(ranges)?ranges.filter(x=>typeof x==='string'&&/^\d\d:\d\d-\d\d:\d\d$/.test(x)).map(x=>({'@type':'OpeningHoursSpecification',dayOfWeek:'https://schema.org/'+days[d],opens:x.split('-')[0],closes:x.split('-')[1]})):[]);
const visibleLink=(label,value)=>{const url=safe(value);return url?'<a class="button" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+'</a>':''};
function renderProfile(r){
  const categories=Array.isArray(r.categories)?r.categories.filter(Boolean).join(' · '):'';
  const img=safe(r.cover_url);const logo=safe(r.logo_url);
  const schedule=Object.entries(days).flatMap(([d,label])=>{
    const ranges=r.weekly_hours?.[d];
    if(!Array.isArray(ranges))return [];
    return ['<li>'+esc(label)+': '+esc(ranges.length?ranges.join(', '):'Closed')+'</li>'];
  });
  const actions=[visibleLink('Website',r.website),visibleLink('View menu',r.menu_url),visibleLink('Order direct',r.ordering_url),r.phone?'<a class="button" href="tel:'+esc(String(r.phone).replace(/[^0-9+]/g,''))+'">'+esc(r.phone)+'</a>':''].filter(Boolean).join('');
  return '<div id="profile-seo-fallback"><div class="profile-hero">'+(img?'<img class="profile-cover" src="'+esc(img)+'" alt="'+esc(r.name)+'">':'')+'<div class="profile-hero-body">'+(logo?'<img class="profile-logo" src="'+esc(logo)+'" alt="'+esc(r.name)+' logo">':'')+(categories?'<small>'+esc(categories)+'</small>':'')+'<h1>'+esc(r.name)+'</h1>'+(r.featured?'<span class="featured-label">Featured restaurant</span>':'')+(r.address?'<p>'+esc(r.address)+'</p>':'')+(r.description?'<p>'+esc(r.description)+'</p>':'')+'</div></div>'+((schedule.length||r.hours||r.closure_notice||r.holiday_hours)?'<section class="profile-section"><h2>Business hours</h2>'+(schedule.length?'<ul>'+schedule.join('')+'</ul>':(r.hours?'<p>'+esc(r.hours)+'</p>':''))+(r.closure_notice?'<p class="hours-notice">'+esc(r.closure_notice)+'</p>':'')+(r.holiday_hours?'<p class="hours-notice">'+esc(r.holiday_hours)+'</p>':'')+'<p class="muted">Confirm current hours directly with the restaurant.</p></section>':'')+(actions?'<div class="profile-actions">'+actions+'</div>':'')+'<p class="muted">For current daily soups, menus, specials and ordering options, allow the interactive restaurant profile to load. Please confirm availability directly with the restaurant.</p></div>';
}
const json=s=>JSON.stringify(s).replace(/</g,'\\u003c');
module.exports=async(req,res)=>{try{
const response=await fetch(db+'/rest/v1/restaurants?select='+publicFields+'&approved=eq.true&is_example=eq.false&city_slug=eq.valparaiso',{headers:{apikey:key}});if(!response.ok)throw Error('Directory unavailable');const rows=await response.json();
res.setHeader('Cache-Control','public, s-maxage=300, stale-while-revalidate=600');
if(req.query.sitemap==='1'){res.setHeader('Content-Type','application/xml; charset=utf-8');return res.end('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+[base+'/',base+'/dinner',base+'/about',base+'/directory',base+'/catering',base+'/food-trucks',base+'/weekly-specials',base+'/happy-hours',base+'/contact',base+'/suggest',...rows.filter(r=>!r.mobile_only).map(r=>base+'/restaurants/'+slug(r.name))].filter((u,i,a)=>a.indexOf(u)===i).map(u=>'<url><loc>'+esc(u)+'</loc></url>').join('')+'</urlset>')}
const r=rows.find(r=>slug(r.name)===req.query.slug);if(!r){res.statusCode=404;res.setHeader('X-Robots-Tag','noindex');return res.end('Restaurant not found')}
const url=base+'/restaurants/'+slug(r.name),title=r.name+' in Valparaiso | Menus & Hours | Valpo Foodie',description=(r.name+' in Valparaiso, Indiana. '+(r.description||'Explore restaurant details, menu, business hours and available ordering links.') ).slice(0,300);
const image=safe(r.cover_url)||safe(r.logo_url);
const schema={'@context':'https://schema.org','@graph':[{'@type':'Restaurant','@id':url+'#restaurant',name:r.name,url,description:r.description||description,telephone:r.phone||undefined,address:addressParts(r.address),servesCuisine:r.categories,hasMenu:safe(r.menu_url),image,sameAs:[safe(r.website)].filter(Boolean),openingHoursSpecification:weekly(r)},{'@type':'WebPage','@id':url+'#webpage',name:title,url,description,mainEntity:{'@id':url+'#restaurant'},isPartOf:{'@type':'WebSite','@id':base+'/#website',name:'Valpo Foodie',url:base+'/'}},{'@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'Valpo Foodie',item:base+'/'},{'@type':'ListItem',position:2,name:'Valparaiso restaurants',item:base+'/directory'},{'@type':'ListItem',position:3,name:r.name,item:url}]}]};
const metadata='<title>'+esc(title)+'</title><meta name="description" content="'+esc(description)+'"><link rel="canonical" href="'+esc(url)+'"><meta property="og:type" content="website"><meta property="og:site_name" content="Valpo Foodie"><meta property="og:title" content="'+esc(title)+'"><meta property="og:description" content="'+esc(description)+'"><meta property="og:url" content="'+esc(url)+'"><meta name="twitter:card" content="'+(image?'summary_large_image':'summary')+'"><meta name="twitter:title" content="'+esc(title)+'"><meta name="twitter:description" content="'+esc(description)+'">'+(image?'<meta property="og:image" content="'+esc(image)+'"><meta name="twitter:image" content="'+esc(image)+'">':'')+'<script type="application/ld+json">'+json(schema)+'</script>';
let html=fs.readFileSync(path.join(process.cwd(),'restaurant.html'),'utf8').replace(/<title>.*?<\/title>/,()=>metadata).replace('<meta name="robots" content="noindex,follow">','<meta name="robots" content="index,follow">').replace('<p id="profile-status" role="status">Loading restaurant…</p>','<p id="profile-status" role="status" class="muted">Loading live restaurant details…</p>').replace('<div id="profile-content"></div>',()=>'<div id="profile-content">'+renderProfile(r)+'</div>');
res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);
}catch(e){res.statusCode=503;res.setHeader('Cache-Control','no-store');res.end('Restaurant directory temporarily unavailable. Please try again.')}};
