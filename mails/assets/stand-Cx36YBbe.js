import{c as e,d as t,h as n,m as r,p as i,s as a}from"./gmail-BEie4fI1.js";var o={kopf:`nachtsee@tirys-mails`,logo:`tiry@tirys-mails`};function s(e){let t=e.replace(/[^\d+]/g,``);return t.startsWith(`+`)?t:t.startsWith(`00`)?`+${t.slice(2)}`:t.startsWith(`0`)?`+49${t.slice(1)}`:t}function c(e){if(!e)return``;let t=[e.name,e.strasse,[e.plz,e.ort].filter(Boolean).join(` `),e.mobil?`Mobil: ${e.mobil.replace(/\s+/g,``)}`:``].map(e=>(e??``).trim()).filter(Boolean);return t.length?`\n\n-- \n${t.join(`
`)}`:``}var l=e=>e.replace(/[&<>"]/g,e=>({"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`})[e]),u=[`#5fd38a`,`#4fc3b8`,`#f6c945`,`#f59a3c`,`#ec5a3f`],d=`#07090c`,f=`#0b0e12`,p=`#1c2129`,m=`#f3efe8`,h=`#c3c8d0`,g=`#7d838d`,_=`#f6c945`,v=`-apple-system, 'SF Pro Display', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif`,y=`'SF Mono', ui-monospace, Menlo, Consolas, 'Courier New', monospace`;function b(e){return e.replace(/\r/g,``).split(/\n{2,}/).map(e=>e.replace(/\s+$/,``)).filter(e=>e.trim()).map(e=>{let t=e.split(`
`).every(e=>e.startsWith(`>`)),n=l(t?e.split(`
`).map(e=>e.replace(/^>\s?/,``)).join(`
`):e).replace(/(https?:\/\/[^\s<]+)/g,`<a href="$1" style="color:${_};text-decoration:underline;text-underline-offset:3px">$1</a>`).replace(/\n/g,`<br>`);return t&&(n=`<!--zitat-->${n}`),n})}function x(e){return e>1048576?`${(e/1048576).toFixed(1).replace(`.`,`,`)} MB`:`${Math.max(1,Math.round(e/1024))} KB`}var S=e=>String(e).padStart(2,`0`);function C(e,t){let n=[46,30,40,20,34];return`<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>${u.map((r,i)=>`<td width="${t}" valign="bottom" style="padding-left:${Math.max(2,t/2)}px"><div style="width:${t}px;height:${Math.round(n[i]/46*e)}px;background:${r};border-radius:${t}px;font-size:1px;line-height:1px">&nbsp;</div></td>`).join(``)}</tr></table>`}function w(e){let t=e.signatur??{},n=(t.name??``).trim()||e.vonName,r=(t.strasse??``).trim(),i=[t.plz,t.ort].map(e=>(e??``).trim()).filter(Boolean).join(` `),a=(t.mobil??``).replace(/\s+/g,``),o=`<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>${u.map(e=>`<td width="16" height="2" bgcolor="${e}" style="background:${e};width:16px;height:2px;font-size:1px;line-height:2px;mso-line-height-rule:exactly">&nbsp;</td><td width="4" style="font-size:1px">&nbsp;</td>`).join(``)}</tr></table>`,c=(e,t)=>`<tr>
      <td width="104" valign="top" style="border-top:1px solid ${p};padding:15px 0 14px;font:600 10px/22px ${y};letter-spacing:2.2px;text-transform:uppercase;color:${_}">${e}</td>
      <td valign="top" style="border-top:1px solid ${p};padding:15px 0 14px;font:400 15px/22px ${v};color:${m}">${t}</td>
    </tr>`,d=[r||i?c(`Anschrift`,[r,i].filter(Boolean).map(l).join(`<span style="color:${g}">&nbsp;&middot;&nbsp;</span>`)):``,a?c(`Mobil`,`<a href="tel:${l(s(a))}" style="color:${m};text-decoration:none;font-weight:600;letter-spacing:0.3px">${l(a)}</a>&nbsp;&nbsp;<a href="tel:${l(s(a))}" style="color:${_};text-decoration:none;font:600 10px/22px ${y};letter-spacing:2px;text-transform:uppercase">Anrufen&nbsp;&rarr;</a>`):``].join(``);return`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
    <tr><td class="tm-gross" style="font:200 36px/1.05 ${v};letter-spacing:-1.2px;color:${m};padding-bottom:16px">${l(n)}</td></tr>
    <tr><td style="padding-bottom:22px">${o}</td></tr>
    ${d?`<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${d}
      <tr><td colspan="2" style="border-top:1px solid ${p};font-size:1px;line-height:1px">&nbsp;</td></tr></table></td></tr>`:``}
    <tr><td style="padding-top:26px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
        <td valign="bottom" style="font:500 10px/1.4 ${y};letter-spacing:2px;text-transform:uppercase;color:${g}">Gesendet mit Tiry&#8217;s Mails</td>
        <td valign="bottom" align="right" width="60">${C(22,5)}</td>
      </tr></table>
    </td></tr>
  </table>`}function T(e){let t=b(e.text),n=l(e.text.replace(/\s+/g,` `).slice(0,140)),r=e.datum??new Date,i=[`Sonntag`,`Montag`,`Dienstag`,`Mittwoch`,`Donnerstag`,`Freitag`,`Samstag`],a=[`Jan`,`Feb`,`Mär`,`Apr`,`Mai`,`Jun`,`Jul`,`Aug`,`Sep`,`Okt`,`Nov`,`Dez`],o=(e.signatur?.name??``).trim()||e.vonName,s=(e.signatur?.ort??``).trim(),c=t.map((e,t)=>e.startsWith(`<!--zitat-->`)?`<tr><td style="padding:2px 0 22px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
        <td width="2" bgcolor="${_}" style="background:${_};width:2px;font-size:1px">&nbsp;</td>
        <td style="padding:2px 0 2px 16px;font:italic 15px/1.6 ${v};color:${g}">${e.slice(12)}</td></tr></table></td></tr>`:`<tr><td class="tm-p${t===0?` tm-lead`:``}" style="padding:0 0 20px;font:${t===0?`500 20px/1.5`:`400 16px/1.75`} ${v};color:${t===0?m:h};letter-spacing:${t===0?`-0.2px`:`0`}">${e}</td></tr>`).join(``),C=(e.links??[]).filter(e=>e.link&&e.link!==`#`),T=(e.links??[]).filter(e=>!e.link||e.link===`#`),E=[...C.map(e=>({name:e.name,info:`${x(e.groesse)} · zum Herunterladen`,href:e.link})),...T.map(e=>({name:e.name,info:`${x(e.groesse)} · zum Herunterladen`,href:``})),...(e.anhaenge??[]).filter(t=>!(e.links??[]).some(e=>e.name===t.name)).map(e=>({name:e.name,info:`${x(e.groesse)} · im Anhang`,href:``}))],D=E.length?`
    <tr><td style="padding:14px 0 10px;font:600 11px/1 ${y};letter-spacing:2px;text-transform:uppercase;color:${g}">${E.length===1?`Datei`:`${E.length} Dateien`}</td></tr>
    ${E.map((e,t)=>`<tr><td style="border-top:1px solid ${p};padding:14px 0">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
        <td width="34" valign="top" style="font:600 12px/22px ${y};color:${_}">${S(t+1)}</td>
        <td valign="top">
          <div style="font:600 16px/22px ${v};color:${m};word-break:break-word">${l(e.name)}</div>
          <div style="font:12px/1.5 ${y};color:${g};padding-top:3px">${l(e.info)}</div>
        </td>
        ${e.href?`<td width="130" align="right" valign="top" style="font:700 13px/22px ${v}"><a href="${l(e.href)}" target="_blank" style="color:${_};text-decoration:none;white-space:nowrap">Herunterladen&nbsp;&rarr;</a></td>`:``}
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
<title>${l(e.betreff)}</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
<style>
  :root{color-scheme:dark;supported-color-schemes:dark}
  body,table,td,a{-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%}
  table,td{mso-table-lspace:0;mso-table-rspace:0}
  img{border:0;outline:none;text-decoration:none;-ms-interpolation-mode:bicubic}
  a[x-apple-data-detectors]{color:inherit!important;text-decoration:none!important}
  @media (max-width:620px){
    .tm-aussen{padding:0!important}
    .tm-rand{padding-left:22px!important;padding-right:22px!important}
    .tm-titel{font-size:31px!important;line-height:1.08!important}
    .tm-lead{font-size:18px!important}
    .tm-gross{font-size:26px!important}
  }
</style>
</head>
<body style="margin:0;padding:0;background:${d};word-spacing:normal">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">${n}&#8199;&#847;&#8199;&#847;&#8199;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${d}" style="background:${d}">
<tr><td align="center" class="tm-aussen" style="padding:28px 10px">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background:${f}" bgcolor="${f}">

  <!-- Kopfzeile: Absender links, Datum als Zifferblatt rechts (große Tageszahl, Wochentag/Monat in Maschinenschrift) -->
  <tr><td class="tm-rand" style="padding:24px 32px 20px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
      <td valign="middle">
        <div style="font:500 16px/1.2 ${v};letter-spacing:-0.1px;color:${m}">${l(o)}</div>
        ${s?`<div style="padding-top:6px;font:500 10px/1 ${y};letter-spacing:2.2px;text-transform:uppercase;color:${g}">${l(s)}</div>`:``}
      </td>
      <td valign="middle" align="right">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
          <td valign="middle" align="right" style="padding-right:14px">
            <div style="font:600 10px/1 ${y};letter-spacing:2.2px;text-transform:uppercase;color:${_}">${i[r.getDay()]}</div>
            <div style="padding-top:6px;font:500 10px/1 ${y};letter-spacing:2.2px;text-transform:uppercase;color:${g}">${a[r.getMonth()]} &middot; ${r.getFullYear()}</div>
          </td>
          <td valign="middle" style="border-left:1px solid ${p};padding-left:14px;font:200 36px/1 ${v};letter-spacing:-1.2px;color:${m}">${S(r.getDate())}</td>
        </tr></table>
      </td>
    </tr></table>
  </td></tr>

  <!-- Signatur-Moment: nächtlicher See mit Lichtsäulen (bewegt) -->
  <tr><td bgcolor="${f}" style="background:${f};font-size:0;line-height:0">
    <img src="${e.bilder?.kopf??`https://tiry38.github.io/Tiry/mails/post/nachtsee.jpg`}" width="600" height="300" alt="" style="display:block;width:100%;max-width:600px;height:auto;border:0">
  </td></tr>

  <!-- Überschrift wie in einem Magazin: Bernstein-Linie, Kennung, riesiger Titel -->
  <tr><td class="tm-rand" style="padding:34px 64px 0 32px">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
      <td width="48" valign="middle"><div style="width:48px;height:2px;background-color:${_};font-size:0;line-height:0;mso-line-height-rule:exactly">&nbsp;</div></td>
      <td style="padding-left:12px;font:600 11px/1 ${y};letter-spacing:2.4px;text-transform:uppercase;color:${_}">Nachricht</td>
    </tr></table>
  </td></tr>
  <tr><td class="tm-rand" style="padding:16px 64px 30px 32px">
    <div class="tm-titel" style="font:800 42px/1.04 ${v};letter-spacing:-1.4px;color:${m}">${l(e.betreff||`Neue Nachricht`)}</div>
  </td></tr>

  <!-- Text: asymmetrische Spalte (rechts mehr Luft) -->
  <tr><td class="tm-rand" style="padding:0 72px 6px 32px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      ${c}
      ${D}
    </table>
  </td></tr>

  <!-- Signatur: Tiry-Logo als Lichtschrift am Wasser, darunter die Daten -->
  <tr><td style="padding:18px 0 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-top:1px solid ${p};font-size:1px;line-height:1px">&nbsp;</td></tr></table></td></tr>
  <tr><td bgcolor="${f}" style="background:${f};font-size:0;line-height:0">
    <img src="${e.bilder?.logo??`https://tiry38.github.io/Tiry/mails/post/kontakt.jpg`}" width="600" height="190" alt="Kontakt" style="display:block;width:100%;max-width:600px;height:auto;border:0;color:${m};font:300 40px/190px ${v}">
  </td></tr>
  <tr><td class="tm-rand" style="padding:4px 32px 34px">${w(e)}</td></tr>

  <!-- Spektrum als Abschluss -->
  <tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse"><tr>${u.map(e=>`<td width="20%" height="3" bgcolor="${e}" style="background:${e};height:3px;line-height:3px;font-size:1px;mso-line-height-rule:exactly">&nbsp;</td>`).join(``)}</tr></table></td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr>
</table>
</body>
</html>`}var E=[{id:`INBOX`,name:`Posteingang`,art:`system`},{id:`STARRED`,name:`Mit Stern`,art:`system`},{id:`SENT`,name:`Gesendet`,art:`system`},{id:`ALLE`,name:`Alle Mails`,art:`system`},{id:`SPAM`,name:`Spam`,art:`system`},{id:`TRASH`,name:`Papierkorb`,art:`system`}],D=e=>(e?.code??e?.status??e?.response?.status)===404||/not found/i.test(String(e?.message)),O=class{gmail;kategorieVon;eigeneAdresse;cache=new Map;volle=new Map;laeuft=new Map;labelNamen=new Map;letzte=[];platz=()=>{};constructor(e,t,n){this.gmail=e,this.kategorieVon=t,this.eigeneAdresse=n}async ordner(){let e=await this.gmail.labels();this.labelNamen.clear();for(let t of e)this.labelNamen.set(t.id,t.name);let t=e.filter(e=>(e.id.startsWith(`Label_`)||!/^[A-Z_]+$/.test(e.id))&&e.name!==`Aufräumer`),n=t.filter(e=>e.name.startsWith(`Aufräumer/`)).map(e=>({id:e.id,name:e.name.slice(10),art:`sorte`})),r=t.filter(e=>!e.name.startsWith(`Aufräumer/`)).map(e=>({id:e.id,name:e.name,art:`firma`})),i=0;try{let e=await this.gmail.listeOrdner(`INBOX`,`is:unread`,void 0,500);i=e.nextPageToken?Math.max(e.ids.length,e.geschaetzt??0):e.ids.length}catch{try{i=(await this.gmail.labelInfo(`INBOX`)).ungelesen}catch{}}return[...E.map(e=>e.id===`INBOX`?{...e,ungelesen:i}:e),...r.sort((e,t)=>e.name.localeCompare(t.name,`de`)),...n.sort((e,t)=>e.name.localeCompare(t.name,`de`))]}zeile(e){let t=n(e.headers.from),r=this.kategorieVon(e.id,e.labelIds);return{id:e.id,threadId:e.threadId,von:t.name||t.adresse,vonAdresse:t.adresse,betreff:i(e.headers.subject??``),vorschau:e.snippet,datum:e.internalDate,ungelesen:e.labelIds.includes(`UNREAD`),stern:e.labelIds.includes(`STARRED`),anhang:/multipart\/mixed/i.test(e.headers[`content-type`]??``),kategorie:r,labelIds:e.labelIds}}async liste(e,t=``,n){let r=e===`ALLE`||t?null:e,i=await this.gmail.listeOrdner(r,t&&`${t} in:anywhere`,n,50),a=Date.now(),o=i.ids.filter(e=>{let t=this.cache.get(e);return!t||a-t.zeit>12e4});if(o.length)for(let e of await this.gmail.holeMetadaten(o))this.cache.set(e.id,{mail:e,zeit:a});if(this.cache.size>3e3)for(let e of[...this.cache.keys()].slice(0,1e3))this.cache.delete(e);return{zeilen:i.ids.map(e=>this.cache.get(e)?.mail).filter(e=>!!e).map(e=>this.zeile(e)),weiter:i.nextPageToken,gesamt:i.geschaetzt}}holeVoll(e){let t=this.volle.get(e);if(t&&Date.now()-t.zeit<6e5)return Promise.resolve(t.roh);let n=this.laeuft.get(e);if(n)return n;let r=this.gmail.holeVoll(e).then(t=>{if(this.volle.set(e,{roh:t,zeit:Date.now()}),this.volle.size>150)for(let e of[...this.volle.keys()].slice(0,50))this.volle.delete(e);return t}).finally(()=>this.laeuft.delete(e));return this.laeuft.set(e,r),r}async vorladen(e){let t=e.filter(e=>!this.volle.has(e)).slice(0,12),n=0;await Promise.all(Array.from({length:Math.min(3,t.length)},async()=>{for(;n<t.length;){let e=t[n++];try{await this.holeVoll(e)}catch{}}}))}async lesen(e){let r=await this.holeVoll(e),a=t(r);if(a.labelIds.includes(`UNREAD`)){this.gmail.modify(e,[],[`UNREAD`]).catch(()=>{}),a.labelIds=a.labelIds.filter(e=>e!==`UNREAD`),r.labelIds=(r.labelIds??[]).filter(e=>e!==`UNREAD`);let t=this.cache.get(e);t&&(t.mail.labelIds=t.mail.labelIds.filter(e=>e!==`UNREAD`))}let o=n(a.headers.from),s=this.kategorieVon(e,a.labelIds),c=s===`phishing`?`Achtung: Diese Mail sieht nach Betrug aus. Klick keine Links an und gib keine Daten ein.`:s===`spam`?`Diese Mail ist wahrscheinlich Spam.`:null;return{...a,von:o.name||o.adresse,vonAdresse:o.adresse,an:a.headers.to??``,cc:a.headers.cc??``,betreff:i(a.headers.subject??``),kategorie:s,warnung:c}}async anhang(e,t){return this.gmail.anhang(e,t.anhangId)}async vorlage(t,i){let a=await this.lesen(t),o=this.eigeneAdresse().toLowerCase(),s=`\n\nAm ${new Date(a.datum).toLocaleString(`de-DE`)} schrieb ${a.von} <${a.vonAdresse}>:\n`+(a.text??(a.html??``).replace(/<style[\s\S]*?<\/style>/gi,``).replace(/<[^>]+>/g,` `).replace(/\s+\n/g,`
`)).split(`
`).map(e=>`> ${e}`).join(`
`),c=a.headers[`reply-to`]||a.headers.from||``,l=[],u=[];return i===`antworten`&&(l=[c]),i===`allen`&&(l=[c],u=[...r(a.an),...r(a.cc)].filter(e=>e.adresse!==o&&e.adresse!==n(c).adresse).map(e=>e.name?`${e.name} <${e.adresse}>`:e.adresse)),{an:l,cc:u,betreff:e(i===`weiter`?`Fwd`:`Re`,a.betreff),text:i===`weiter`?`\n\n---------- Weitergeleitete Nachricht ----------\nVon: ${a.von} <${a.vonAdresse}>\nDatum: ${new Date(a.datum).toLocaleString(`de-DE`)}\nBetreff: ${a.betreff}\n\n${a.text??``}`:s,threadId:i===`weiter`?void 0:a.threadId,inReplyTo:i===`weiter`?void 0:a.headers[`message-id`],references:i===`weiter`?void 0:[a.headers.references,a.headers[`message-id`]].filter(Boolean).join(` `)}}async senden(e){let t=e.an.flatMap(e=>e.split(/[,;]/)).map(e=>e.trim()).filter(Boolean);if(!t.length)throw Error(`Bitte mindestens einen Empfänger eintragen.`);for(let n of[...t,...e.cc??[],...e.bcc??[]])if(!/@[^@\s>]+\.[^@\s>]+/.test(n))throw Error(`„${n}“ ist keine gültige Adresse.`);let n=e.bilder?{kopf:`cid:${o.kopf}`,logo:`cid:${o.logo}`}:void 0,r=e.gestaltet===!1?void 0:T({betreff:e.betreff,text:e.text,vonName:e.vonName??`Tiry`,links:e.links,signatur:e.signatur,bilder:n,anhaenge:e.anhaenge?.map(e=>({name:e.name,groesse:e.daten.length}))}),i=a({von:this.eigeneAdresse(),an:t,cc:e.cc,bcc:e.bcc,betreff:e.betreff,text:e.text+c(e.signatur),inReplyTo:e.inReplyTo,references:e.references,anhaenge:e.anhaenge,html:r,bilder:r&&e.bilder?[{cid:o.kopf,mime:`image/jpeg`,name:`nachtsee.jpg`,daten:e.bilder.kopf},{cid:o.logo,mime:`image/jpeg`,name:`kontakt.jpg`,daten:e.bilder.logo}]:void 0});await this.gmail.sendeMail(i,e.threadId)}async aktion(e,t){let n=e.map(e=>this.cache.get(e)?.mail).filter(e=>!!e),r=e.filter(e=>!this.cache.has(e)),i=[...n.map(e=>structuredClone(e)),...r.length?await this.gmail.holeMetadaten(r):[]];this.letzte=i.map(e=>({id:e.id,vorher:[...e.labelIds],groesse:e.sizeEstimate??0})),t===`papierkorb`&&this.platz(i.filter(e=>!e.labelIds.includes(`TRASH`)).reduce((e,t)=>e+(t.sizeEstimate??0),0)),await Promise.all(i.map(async e=>{t===`papierkorb`?await this.gmail.trash(e.id):t===`archiv`?await this.gmail.modify(e.id,[],[`INBOX`]):t===`posteingang`?(e.labelIds.includes(`TRASH`)&&await this.gmail.untrash(e.id),await this.gmail.modify(e.id,[`INBOX`],[`SPAM`])):t===`stern`?await this.gmail.modify(e.id,[`STARRED`],[]):t===`sternWeg`?await this.gmail.modify(e.id,[],[`STARRED`]):t===`gelesen`?await this.gmail.modify(e.id,[],[`UNREAD`]):t===`ungelesen`?await this.gmail.modify(e.id,[`UNREAD`],[]):await this.gmail.modify(e.id,[t.ordner],[`INBOX`]),this.cache.delete(e.id),this.volle.delete(e.id)}))}async rueckgaengig(){let e=0;for(let{id:t,vorher:n,groesse:r}of this.letzte){let[i]=await this.gmail.holeMetadaten([t]);if(!i)continue;i.labelIds.includes(`TRASH`)&&!n.includes(`TRASH`)&&(await this.gmail.untrash(t),this.platz(-(r??0)),[i]=await this.gmail.holeMetadaten([t]));let a=n.filter(e=>!i.labelIds.includes(e)&&e!==`TRASH`),o=i.labelIds.filter(e=>!n.includes(e)&&e!==`TRASH`);(a.length||o.length)&&await this.gmail.modify(t,a,o),this.cache.delete(t),e++}return this.letzte=[],e}async ordnerInhalt(e){this.labelNamen.size||await this.ordner();let t=this.labelNamen.get(e)??e;try{let n=(await this.alleIds(e,`is:starred`)).length;return{name:t,gesamt:(await this.gmail.labelInfo(e)).gesamt,stern:n}}catch(e){if(D(e))return{name:t,gesamt:0,stern:0,fehlt:!0};throw e}}async alleGelesen(e){let t=await this.alleIds(e,`is:unread`);for(let e=0;e<t.length;e+=1e3)await this.gmail.batchModify(t.slice(e,e+1e3),[],[`UNREAD`]);for(let e of t){let t=this.cache.get(e);t&&(t.mail.labelIds=t.mail.labelIds.filter(e=>e!==`UNREAD`))}return t}async wiederUngelesen(e){for(let t=0;t<e.length;t+=1e3)await this.gmail.batchModify(e.slice(t,t+1e3),[`UNREAD`],[]);for(let t of e){let e=this.cache.get(t);e&&!e.mail.labelIds.includes(`UNREAD`)&&e.mail.labelIds.push(`UNREAD`)}}async alleIds(e,t=``){let n=[],r;try{do{let i=await this.gmail.listeOrdner(e,t,r,500);n.push(...i.ids),r=i.nextPageToken}while(r)}catch(e){if(!D(e))throw e}return[...new Set(n)]}async ordnerLoeschen(e,t=()=>{}){if(/^[A-Z_]+$/.test(e))throw Error(`System-Ordner (Posteingang, Gesendet …) kann man nicht löschen.`);this.labelNamen.size||await this.ordner();let n=this.labelNamen.get(e)??e,r=await this.alleIds(e,`-is:starred`),i=(await this.alleIds(e,`is:starred`)).length,a=0;for(let e=0;e<r.length;e+=100){let n=r.slice(e,e+100);for(let e of await this.gmail.holeMetadaten(n))a+=e.sizeEstimate??0;for(let i=0;i<n.length;i++){try{await this.gmail.trash(n[i])}catch(e){if(!D(e))throw e}this.cache.delete(n[i]),((e+i)%10==9||e+i===r.length-1)&&t(e+i+1,r.length)}}if(this.platz(a),this.gmail.labelLoeschen)try{await this.gmail.labelLoeschen(e)}catch(e){if(!D(e))throw e}return{name:n,papierkorb:r,stern:i,bytes:a}}async ordnerWiederherstellen(e,t){let n;try{n=await this.gmail.labelAnlegen(e)}catch{n=(await this.gmail.labels()).find(t=>t.name===e)?.id??``}let r=0;for(let e of t)try{await this.gmail.untrash(e),n&&await this.gmail.modify(e,[n],[]),r++}catch{}return r}async ordnerAnlegen(e){let t=e.trim().replace(/[\\]/g,` `);if(!t)throw Error(`Name fehlt.`);return this.gmail.labelAnlegen(t)}},k={wichtig:`Wichtig`,persoenlich:`Persönlich`,werbung:`Werbung`,newsletter:`Newsletter`,benachrichtigung:`Benachrichtigung`,spam:`Spam`,phishing:`Phishing`},A=`Tiry's Mails · Stand vom Aufräumer (bitte nicht löschen)`,j=`Tiry's Mails · Stand vom Handy (bitte nicht löschen)`,M=e=>e===`laeuft`||e===`zaehlt`||e===`vorschau`,N=`----- TIRYS-MAILS-STAND -----`,P=`----- ENDE -----`,F=e=>e===`spam`||e===`phishing`?`muell`:e;function I(e){if(e.status===`zu_pruefen`)return{ziel:`pruefen`};if(e.status===`geschuetzt`)return{ziel:`geschuetzt`};if(e.aktionen.includes(`papierkorb`))return{ziel:`papierkorb`};let t=/Ordner „([^“]+)“/.exec(e.begruendung)?.[1];return t?{ziel:`ordner`,ordner:t}:e.aktionen.includes(`archivieren`)?{ziel:`archiv`}:{ziel:`bleibt`}}function L(e,t,n=A){let r=JSON.stringify(e),i=`Diesen Entwurf schreibt dein PC-Programm Tiry's Mails – die Handy-App liest daraus die Aufräum-Übersicht.\nBitte nicht löschen und nicht absenden (er wird von selbst aktuell gehalten).\n\n${N}\n${btoa(String.fromCharCode(...new TextEncoder().encode(r))).replace(/.{76}/g,`$&
`)}\n${P}\n`;return[`To: ${t}`,`Subject: =?UTF-8?B?${btoa(String.fromCharCode(...new TextEncoder().encode(n)))}?=`,`MIME-Version: 1.0`,`Content-Type: text/plain; charset=UTF-8`,`Content-Transfer-Encoding: 8bit`,``,i].join(`\r
`)}function R(e){let t=e.indexOf(N),n=e.indexOf(P);if(t<0||n<t)return null;try{let r=atob(e.slice(t+29,n).replace(/\s+/g,``)),i=JSON.parse(new TextDecoder().decode(Uint8Array.from(r,e=>e.charCodeAt(0))));return i?.v===1?i:null}catch{return null}}export{R as a,k as c,F as i,O as l,A as n,L as o,M as r,I as s,j as t};