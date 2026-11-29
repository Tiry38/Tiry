import{c as e,d as t,h as n,m as r,p as i,s as a}from"./gmail-CjWf5yLz.js";var o=e=>e.replace(/[&<>"]/g,e=>({"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`})[e]),s=`https://tiry38.github.io/Tiry/mails/post/nachtsee.gif`,c=[`#5fd38a`,`#4fc3b8`,`#f6c945`,`#f59a3c`,`#ec5a3f`],l=`#07090c`,u=`#0b0e12`,d=`#1c2129`,f=`#f3efe8`,p=`#c3c8d0`,m=`#7d838d`,h=`#f6c945`,g=`-apple-system, 'SF Pro Display', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif`,_=`'SF Mono', ui-monospace, Menlo, Consolas, 'Courier New', monospace`;function v(e){return e.replace(/\r/g,``).split(/\n{2,}/).map(e=>e.replace(/\s+$/,``)).filter(e=>e.trim()).map(e=>{let t=e.split(`
`).every(e=>e.startsWith(`>`)),n=o(t?e.split(`
`).map(e=>e.replace(/^>\s?/,``)).join(`
`):e).replace(/(https?:\/\/[^\s<]+)/g,`<a href="$1" style="color:${h};text-decoration:underline;text-underline-offset:3px">$1</a>`).replace(/\n/g,`<br>`);return t&&(n=`<!--zitat-->${n}`),n})}function y(e){return e>1048576?`${(e/1048576).toFixed(1).replace(`.`,`,`)} MB`:`${Math.max(1,Math.round(e/1024))} KB`}var b=e=>String(e).padStart(2,`0`);function x(e,t){let n=[46,30,40,20,34];return`<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>${c.map((r,i)=>`<td width="${t}" valign="bottom" style="padding-left:${Math.max(2,t/2)}px"><div style="width:${t}px;height:${Math.round(n[i]/46*e)}px;background:${r};border-radius:${t}px;font-size:1px;line-height:1px">&nbsp;</div></td>`).join(``)}</tr></table>`}function S(e){let t=v(e.text),n=o(e.text.replace(/\s+/g,` `).slice(0,140)),r=e.datum??new Date,i=`${b(r.getDate())}.${b(r.getMonth()+1)}.${r.getFullYear()}`,a=t.map((e,t)=>e.startsWith(`<!--zitat-->`)?`<tr><td style="padding:2px 0 22px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
        <td width="2" bgcolor="${h}" style="background:${h};width:2px;font-size:1px">&nbsp;</td>
        <td style="padding:2px 0 2px 16px;font:italic 15px/1.6 ${g};color:${m}">${e.slice(12)}</td></tr></table></td></tr>`:`<tr><td class="tm-p${t===0?` tm-lead`:``}" style="padding:0 0 20px;font:${t===0?`500 20px/1.5`:`400 16px/1.75`} ${g};color:${t===0?f:p};letter-spacing:${t===0?`-0.2px`:`0`}">${e}</td></tr>`).join(``),S=(e.links??[]).filter(e=>e.link&&e.link!==`#`),C=(e.links??[]).filter(e=>!e.link||e.link===`#`),w=[...S.map(e=>({name:e.name,info:`${y(e.groesse)} · zum Herunterladen`,href:e.link})),...C.map(e=>({name:e.name,info:`${y(e.groesse)} · zum Herunterladen`,href:``})),...(e.anhaenge??[]).filter(t=>!(e.links??[]).some(e=>e.name===t.name)).map(e=>({name:e.name,info:`${y(e.groesse)} · im Anhang`,href:``}))],T=w.length?`
    <tr><td style="padding:14px 0 10px;font:600 11px/1 ${_};letter-spacing:2px;text-transform:uppercase;color:${m}">${w.length===1?`Datei`:`${w.length} Dateien`}</td></tr>
    ${w.map((e,t)=>`<tr><td style="border-top:1px solid ${d};padding:14px 0">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
        <td width="34" valign="top" style="font:600 12px/22px ${_};color:${h}">${b(t+1)}</td>
        <td valign="top">
          <div style="font:600 16px/22px ${g};color:${f};word-break:break-word">${o(e.name)}</div>
          <div style="font:12px/1.5 ${_};color:${m};padding-top:3px">${o(e.info)}</div>
        </td>
        ${e.href?`<td width="130" align="right" valign="top" style="font:700 13px/22px ${g}"><a href="${o(e.href)}" target="_blank" style="color:${h};text-decoration:none;white-space:nowrap">Herunterladen&nbsp;&rarr;</a></td>`:``}
      </tr></table></td></tr>`).join(``)}
    <tr><td style="font-size:1px;line-height:1px;padding-bottom:8px">&nbsp;</td></tr>`:``;return`<!doctype html>
<html lang="de" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<meta name="x-apple-disable-message-reformatting">
<title>${o(e.betreff)}</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
<style>
  :root{color-scheme:dark;supported-color-schemes:dark}
  body,table,td,a{-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%}
  table,td{mso-table-lspace:0;mso-table-rspace:0}
  img{border:0;outline:none;text-decoration:none;-ms-interpolation-mode:bicubic}
  a[x-apple-data-detectors]{color:inherit!important;text-decoration:none!important}
  /* Apple Mail / iOS: Licht läuft über die Bernstein-Linie, Überschrift taucht auf */
  @keyframes tmLicht{0%{background-position:-160px 0}100%{background-position:520px 0}}
  @keyframes tmAuf{from{opacity:0;transform:translateY(14px);letter-spacing:4px}to{opacity:1;transform:none}}
  .tm-licht{background-image:linear-gradient(90deg,rgba(246,201,69,0) 0,rgba(246,201,69,.9) 70px,rgba(255,250,235,1) 80px,rgba(246,201,69,.9) 90px,rgba(246,201,69,0) 160px)!important;background-repeat:no-repeat!important;animation:tmLicht 3.2s cubic-bezier(.6,0,.2,1) infinite}
  .tm-titel{animation:tmAuf 1.1s cubic-bezier(.2,.8,.2,1) both}
  @media (prefers-reduced-motion:reduce){.tm-licht,.tm-titel{animation:none!important}}
  @media (max-width:620px){
    .tm-aussen{padding:0!important}
    .tm-rand{padding-left:22px!important;padding-right:22px!important}
    .tm-titel{font-size:31px!important;line-height:1.08!important}
    .tm-lead{font-size:18px!important}
    .tm-gross{font-size:26px!important}
  }
</style>
</head>
<body style="margin:0;padding:0;background:${l};word-spacing:normal">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">${n}&#8199;&#847;&#8199;&#847;&#8199;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${l}" style="background:${l}">
<tr><td align="center" class="tm-aussen" style="padding:28px 10px">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background:${u}" bgcolor="${u}">

  <!-- Kopfzeile: Absender und Datum in Maschinenschrift -->
  <tr><td class="tm-rand" style="padding:20px 32px 18px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
      <td valign="middle" width="46">${x(18,4)}</td>
      <td valign="middle" style="padding-left:10px;font:600 11px/1 ${_};letter-spacing:2.4px;text-transform:uppercase;color:${f}">${o(e.vonName)}</td>
      <td valign="middle" align="right" style="font:500 11px/1 ${_};letter-spacing:1.6px;color:${m}">${i}</td>
    </tr></table>
  </td></tr>

  <!-- Signatur-Moment: nächtlicher See mit Lichtsäulen (bewegt) -->
  <tr><td bgcolor="#090b0f" style="background:#090b0f;font-size:0;line-height:0">
    <img src="${s}" width="600" height="300" alt="" style="display:block;width:100%;max-width:600px;height:auto;border:0">
  </td></tr>

  <!-- Überschrift wie in einem Magazin: Bernstein-Linie, Kennung, riesiger Titel -->
  <tr><td class="tm-rand" style="padding:34px 64px 0 32px">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
      <td width="48" valign="middle"><div class="tm-licht" style="width:48px;height:2px;background-color:${h};font-size:0;line-height:0;mso-line-height-rule:exactly">&nbsp;</div></td>
      <td style="padding-left:12px;font:600 11px/1 ${_};letter-spacing:2.4px;text-transform:uppercase;color:${h}">Nachricht</td>
    </tr></table>
  </td></tr>
  <tr><td class="tm-rand" style="padding:16px 64px 30px 32px">
    <div class="tm-titel" style="font:800 42px/1.04 ${g};letter-spacing:-1.4px;color:${f}">${o(e.betreff||`Neue Nachricht`)}</div>
  </td></tr>

  <!-- Text: asymmetrische Spalte (rechts mehr Luft) -->
  <tr><td class="tm-rand" style="padding:0 72px 6px 32px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      ${a}
      ${T}
    </table>
  </td></tr>

  <!-- Unterschrift -->
  <tr><td class="tm-rand" style="padding:10px 32px 36px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
      <td style="border-top:1px solid ${d};padding-top:22px">
        <div class="tm-gross" style="font:300 30px/1.1 ${g};letter-spacing:-0.8px;color:${f}">${o(e.vonName)}</div>
        <div style="padding-top:10px;font:500 10px/1.4 ${_};letter-spacing:2px;text-transform:uppercase;color:${m}">Gesendet mit Tiry&#8217;s Mails</div>
      </td>
      <td valign="bottom" align="right" style="border-top:1px solid ${d};padding-top:22px">${x(30,6)}</td>
    </tr></table>
  </td></tr>

  <!-- Spektrum als Abschluss -->
  <tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse"><tr>${c.map(e=>`<td width="20%" height="3" bgcolor="${e}" style="background:${e};height:3px;line-height:3px;font-size:1px;mso-line-height-rule:exactly">&nbsp;</td>`).join(``)}</tr></table></td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr>
</table>
</body>
</html>`}var C=[{id:`INBOX`,name:`Posteingang`,art:`system`},{id:`STARRED`,name:`Mit Stern`,art:`system`},{id:`SENT`,name:`Gesendet`,art:`system`},{id:`ALLE`,name:`Alle Mails`,art:`system`},{id:`SPAM`,name:`Spam`,art:`system`},{id:`TRASH`,name:`Papierkorb`,art:`system`}],w=e=>(e?.code??e?.status??e?.response?.status)===404||/not found/i.test(String(e?.message)),T=class{gmail;kategorieVon;eigeneAdresse;cache=new Map;volle=new Map;laeuft=new Map;labelNamen=new Map;letzte=[];platz=()=>{};constructor(e,t,n){this.gmail=e,this.kategorieVon=t,this.eigeneAdresse=n}async ordner(){let e=await this.gmail.labels();this.labelNamen.clear();for(let t of e)this.labelNamen.set(t.id,t.name);let t=e.filter(e=>(e.id.startsWith(`Label_`)||!/^[A-Z_]+$/.test(e.id))&&e.name!==`Aufräumer`),n=t.filter(e=>e.name.startsWith(`Aufräumer/`)).map(e=>({id:e.id,name:e.name.slice(10),art:`sorte`})),r=t.filter(e=>!e.name.startsWith(`Aufräumer/`)).map(e=>({id:e.id,name:e.name,art:`firma`})),i=0;try{let e=await this.gmail.listeOrdner(`INBOX`,`is:unread`,void 0,500);i=e.nextPageToken?Math.max(e.ids.length,e.geschaetzt??0):e.ids.length}catch{try{i=(await this.gmail.labelInfo(`INBOX`)).ungelesen}catch{}}return[...C.map(e=>e.id===`INBOX`?{...e,ungelesen:i}:e),...r.sort((e,t)=>e.name.localeCompare(t.name,`de`)),...n.sort((e,t)=>e.name.localeCompare(t.name,`de`))]}zeile(e){let t=n(e.headers.from),r=this.kategorieVon(e.id,e.labelIds);return{id:e.id,threadId:e.threadId,von:t.name||t.adresse,vonAdresse:t.adresse,betreff:i(e.headers.subject??``),vorschau:e.snippet,datum:e.internalDate,ungelesen:e.labelIds.includes(`UNREAD`),stern:e.labelIds.includes(`STARRED`),anhang:/multipart\/mixed/i.test(e.headers[`content-type`]??``),kategorie:r,labelIds:e.labelIds}}async liste(e,t=``,n){let r=e===`ALLE`||t?null:e,i=await this.gmail.listeOrdner(r,t&&`${t} in:anywhere`,n,50),a=Date.now(),o=i.ids.filter(e=>{let t=this.cache.get(e);return!t||a-t.zeit>12e4});if(o.length)for(let e of await this.gmail.holeMetadaten(o))this.cache.set(e.id,{mail:e,zeit:a});if(this.cache.size>3e3)for(let e of[...this.cache.keys()].slice(0,1e3))this.cache.delete(e);return{zeilen:i.ids.map(e=>this.cache.get(e)?.mail).filter(e=>!!e).map(e=>this.zeile(e)),weiter:i.nextPageToken,gesamt:i.geschaetzt}}holeVoll(e){let t=this.volle.get(e);if(t&&Date.now()-t.zeit<6e5)return Promise.resolve(t.roh);let n=this.laeuft.get(e);if(n)return n;let r=this.gmail.holeVoll(e).then(t=>{if(this.volle.set(e,{roh:t,zeit:Date.now()}),this.volle.size>150)for(let e of[...this.volle.keys()].slice(0,50))this.volle.delete(e);return t}).finally(()=>this.laeuft.delete(e));return this.laeuft.set(e,r),r}async vorladen(e){let t=e.filter(e=>!this.volle.has(e)).slice(0,12),n=0;await Promise.all(Array.from({length:Math.min(3,t.length)},async()=>{for(;n<t.length;){let e=t[n++];try{await this.holeVoll(e)}catch{}}}))}async lesen(e){let r=await this.holeVoll(e),a=t(r);if(a.labelIds.includes(`UNREAD`)){this.gmail.modify(e,[],[`UNREAD`]).catch(()=>{}),a.labelIds=a.labelIds.filter(e=>e!==`UNREAD`),r.labelIds=(r.labelIds??[]).filter(e=>e!==`UNREAD`);let t=this.cache.get(e);t&&(t.mail.labelIds=t.mail.labelIds.filter(e=>e!==`UNREAD`))}let o=n(a.headers.from),s=this.kategorieVon(e,a.labelIds),c=s===`phishing`?`Achtung: Diese Mail sieht nach Betrug aus. Klick keine Links an und gib keine Daten ein.`:s===`spam`?`Diese Mail ist wahrscheinlich Spam.`:null;return{...a,von:o.name||o.adresse,vonAdresse:o.adresse,an:a.headers.to??``,cc:a.headers.cc??``,betreff:i(a.headers.subject??``),kategorie:s,warnung:c}}async anhang(e,t){return this.gmail.anhang(e,t.anhangId)}async vorlage(t,i){let a=await this.lesen(t),o=this.eigeneAdresse().toLowerCase(),s=`\n\nAm ${new Date(a.datum).toLocaleString(`de-DE`)} schrieb ${a.von} <${a.vonAdresse}>:\n`+(a.text??(a.html??``).replace(/<style[\s\S]*?<\/style>/gi,``).replace(/<[^>]+>/g,` `).replace(/\s+\n/g,`
`)).split(`
`).map(e=>`> ${e}`).join(`
`),c=a.headers[`reply-to`]||a.headers.from||``,l=[],u=[];return i===`antworten`&&(l=[c]),i===`allen`&&(l=[c],u=[...r(a.an),...r(a.cc)].filter(e=>e.adresse!==o&&e.adresse!==n(c).adresse).map(e=>e.name?`${e.name} <${e.adresse}>`:e.adresse)),{an:l,cc:u,betreff:e(i===`weiter`?`Fwd`:`Re`,a.betreff),text:i===`weiter`?`\n\n---------- Weitergeleitete Nachricht ----------\nVon: ${a.von} <${a.vonAdresse}>\nDatum: ${new Date(a.datum).toLocaleString(`de-DE`)}\nBetreff: ${a.betreff}\n\n${a.text??``}`:s,threadId:i===`weiter`?void 0:a.threadId,inReplyTo:i===`weiter`?void 0:a.headers[`message-id`],references:i===`weiter`?void 0:[a.headers.references,a.headers[`message-id`]].filter(Boolean).join(` `)}}async senden(e){let t=e.an.flatMap(e=>e.split(/[,;]/)).map(e=>e.trim()).filter(Boolean);if(!t.length)throw Error(`Bitte mindestens einen Empfänger eintragen.`);for(let n of[...t,...e.cc??[],...e.bcc??[]])if(!/@[^@\s>]+\.[^@\s>]+/.test(n))throw Error(`„${n}“ ist keine gültige Adresse.`);let n=e.gestaltet===!1?void 0:S({betreff:e.betreff,text:e.text,vonName:e.vonName??`Tiry`,links:e.links,anhaenge:e.anhaenge?.map(e=>({name:e.name,groesse:e.daten.length}))}),r=a({von:this.eigeneAdresse(),an:t,cc:e.cc,bcc:e.bcc,betreff:e.betreff,text:e.text,inReplyTo:e.inReplyTo,references:e.references,anhaenge:e.anhaenge,html:n});await this.gmail.sendeMail(r,e.threadId)}async aktion(e,t){let n=e.map(e=>this.cache.get(e)?.mail).filter(e=>!!e),r=e.filter(e=>!this.cache.has(e)),i=[...n.map(e=>structuredClone(e)),...r.length?await this.gmail.holeMetadaten(r):[]];this.letzte=i.map(e=>({id:e.id,vorher:[...e.labelIds],groesse:e.sizeEstimate??0})),t===`papierkorb`&&this.platz(i.filter(e=>!e.labelIds.includes(`TRASH`)).reduce((e,t)=>e+(t.sizeEstimate??0),0)),await Promise.all(i.map(async e=>{t===`papierkorb`?await this.gmail.trash(e.id):t===`archiv`?await this.gmail.modify(e.id,[],[`INBOX`]):t===`posteingang`?(e.labelIds.includes(`TRASH`)&&await this.gmail.untrash(e.id),await this.gmail.modify(e.id,[`INBOX`],[`SPAM`])):t===`stern`?await this.gmail.modify(e.id,[`STARRED`],[]):t===`sternWeg`?await this.gmail.modify(e.id,[],[`STARRED`]):t===`gelesen`?await this.gmail.modify(e.id,[],[`UNREAD`]):t===`ungelesen`?await this.gmail.modify(e.id,[`UNREAD`],[]):await this.gmail.modify(e.id,[t.ordner],[`INBOX`]),this.cache.delete(e.id),this.volle.delete(e.id)}))}async rueckgaengig(){let e=0;for(let{id:t,vorher:n,groesse:r}of this.letzte){let[i]=await this.gmail.holeMetadaten([t]);if(!i)continue;i.labelIds.includes(`TRASH`)&&!n.includes(`TRASH`)&&(await this.gmail.untrash(t),this.platz(-(r??0)),[i]=await this.gmail.holeMetadaten([t]));let a=n.filter(e=>!i.labelIds.includes(e)&&e!==`TRASH`),o=i.labelIds.filter(e=>!n.includes(e)&&e!==`TRASH`);(a.length||o.length)&&await this.gmail.modify(t,a,o),this.cache.delete(t),e++}return this.letzte=[],e}async ordnerInhalt(e){this.labelNamen.size||await this.ordner();let t=this.labelNamen.get(e)??e;try{let n=(await this.alleIds(e,`is:starred`)).length;return{name:t,gesamt:(await this.gmail.labelInfo(e)).gesamt,stern:n}}catch(e){if(w(e))return{name:t,gesamt:0,stern:0,fehlt:!0};throw e}}async alleGelesen(e){let t=await this.alleIds(e,`is:unread`);for(let e=0;e<t.length;e+=1e3)await this.gmail.batchModify(t.slice(e,e+1e3),[],[`UNREAD`]);for(let e of t){let t=this.cache.get(e);t&&(t.mail.labelIds=t.mail.labelIds.filter(e=>e!==`UNREAD`))}return t}async wiederUngelesen(e){for(let t=0;t<e.length;t+=1e3)await this.gmail.batchModify(e.slice(t,t+1e3),[`UNREAD`],[]);for(let t of e){let e=this.cache.get(t);e&&!e.mail.labelIds.includes(`UNREAD`)&&e.mail.labelIds.push(`UNREAD`)}}async alleIds(e,t=``){let n=[],r;try{do{let i=await this.gmail.listeOrdner(e,t,r,500);n.push(...i.ids),r=i.nextPageToken}while(r)}catch(e){if(!w(e))throw e}return[...new Set(n)]}async ordnerLoeschen(e,t=()=>{}){if(/^[A-Z_]+$/.test(e))throw Error(`System-Ordner (Posteingang, Gesendet …) kann man nicht löschen.`);this.labelNamen.size||await this.ordner();let n=this.labelNamen.get(e)??e,r=await this.alleIds(e,`-is:starred`),i=(await this.alleIds(e,`is:starred`)).length,a=0;for(let e=0;e<r.length;e+=100){let n=r.slice(e,e+100);for(let e of await this.gmail.holeMetadaten(n))a+=e.sizeEstimate??0;for(let i=0;i<n.length;i++){try{await this.gmail.trash(n[i])}catch(e){if(!w(e))throw e}this.cache.delete(n[i]),((e+i)%10==9||e+i===r.length-1)&&t(e+i+1,r.length)}}if(this.platz(a),this.gmail.labelLoeschen)try{await this.gmail.labelLoeschen(e)}catch(e){if(!w(e))throw e}return{name:n,papierkorb:r,stern:i,bytes:a}}async ordnerWiederherstellen(e,t){let n;try{n=await this.gmail.labelAnlegen(e)}catch{n=(await this.gmail.labels()).find(t=>t.name===e)?.id??``}let r=0;for(let e of t)try{await this.gmail.untrash(e),n&&await this.gmail.modify(e,[n],[]),r++}catch{}return r}async ordnerAnlegen(e){let t=e.trim().replace(/[\\]/g,` `);if(!t)throw Error(`Name fehlt.`);return this.gmail.labelAnlegen(t)}},E={wichtig:`Wichtig`,persoenlich:`Persönlich`,werbung:`Werbung`,newsletter:`Newsletter`,benachrichtigung:`Benachrichtigung`,spam:`Spam`,phishing:`Phishing`},D=`Tiry's Mails · Stand vom Aufräumer (bitte nicht löschen)`,O=`----- TIRYS-MAILS-STAND -----`,k=`----- ENDE -----`,A=e=>e===`spam`||e===`phishing`?`muell`:e;function j(e){if(e.status===`zu_pruefen`)return{ziel:`pruefen`};if(e.status===`geschuetzt`)return{ziel:`geschuetzt`};if(e.aktionen.includes(`papierkorb`))return{ziel:`papierkorb`};let t=/Ordner „([^“]+)“/.exec(e.begruendung)?.[1];return t?{ziel:`ordner`,ordner:t}:e.aktionen.includes(`archivieren`)?{ziel:`archiv`}:{ziel:`bleibt`}}function M(e,t){let n=JSON.stringify(e),r=`Diesen Entwurf schreibt dein PC-Programm Tiry's Mails – die Handy-App liest daraus die Aufräum-Übersicht.\nBitte nicht löschen und nicht absenden (er wird von selbst aktuell gehalten).\n\n${O}\n${btoa(String.fromCharCode(...new TextEncoder().encode(n))).replace(/.{76}/g,`$&
`)}\n${k}\n`;return[`To: ${t}`,`Subject: =?UTF-8?B?${btoa(String.fromCharCode(...new TextEncoder().encode(D)))}?=`,`MIME-Version: 1.0`,`Content-Type: text/plain; charset=UTF-8`,`Content-Transfer-Encoding: 8bit`,``,r].join(`\r
`)}function N(e){let t=e.indexOf(O),n=e.indexOf(k);if(t<0||n<t)return null;try{let r=atob(e.slice(t+29,n).replace(/\s+/g,``)),i=JSON.parse(new TextDecoder().decode(Uint8Array.from(r,e=>e.charCodeAt(0))));return i?.v===1?i:null}catch{return null}}export{j as a,M as i,A as n,E as o,N as r,T as s,D as t};