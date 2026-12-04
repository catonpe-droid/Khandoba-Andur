window.templeRenderArticle=function(body,article,showCover=false){body.replaceChildren();
function safeImage(url){try{const u=new URL(url);return u.protocol==="https:"}catch{return false}}
function addImage(url,alt){if(!safeImage(url)||/InShot_20251226_134500128\.jpg|cleardot\.gif/i.test(url))return;const figure=document.createElement("figure"),img=document.createElement("img");img.loading="lazy";img.decoding="async";img.alt=alt||article.title;img.src=url;img.onerror=()=>figure.remove();figure.append(img);if(alt&&alt.trim()&&alt.trim()!==article.title){const cap=document.createElement("figcaption");cap.textContent=alt;figure.append(cap)}body.append(figure)}
function inline(el,text,depth=0){
 if(depth>8){el.append(document.createTextNode(text));return}
 const re=/\\([\\*#_~<>\[\]-])|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|\*\*\*([^*\n]+)\*\*\*|\*\*([^*\n]+)\*\*|<u>([^<\n]+)<\/u>|~~([^~\n]+)~~|\*([^*\n]+)\*/gi;
 let cursor=0,m;while((m=re.exec(text))){
  el.append(document.createTextNode(text.slice(cursor,m.index)));
  if(m[1])el.append(document.createTextNode(m[1]));
  else if(m[2]){const a=document.createElement('a');try{const u=new URL(m[3]);if(!['https:','http:'].includes(u.protocol))throw Error();a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';inline(a,m[2],depth+1);el.append(a)}catch{el.append(document.createTextNode(m[2]))}}
  else{const node=document.createElement(m[4]||m[5]?'strong':m[6]?'u':m[7]?'s':'em');if(m[4]){const em=document.createElement('em');inline(em,m[4],depth+1);node.append(em)}else inline(node,m[5]||m[6]||m[7]||m[8]||'',depth+1);el.append(node)}
  cursor=re.lastIndex;
 }el.append(document.createTextNode(text.slice(cursor)));
}
function addText(text){text=text.trim();if(!text)return;if(/^(-{3,}|\*{3,})$/.test(text)){body.append(document.createElement('hr'));return}const lines=text.split(/\n/).map(t=>t.trim()).filter(Boolean);if(lines.length&&lines.every(t=>/^[-*+]\s+/.test(t)||/^\d+[.)]\s+/.test(t))){const list=document.createElement(/^\d/.test(lines[0])?"ol":"ul");for(const t of lines){const li=document.createElement("li");inline(li,t.replace(/^(?:[-*+]|\d+[.)])\s+/,""));list.append(li)}body.append(list);return}
const standalone=text.match(/^\*\*([^*\n]+)\*\*$/),markdownHeading=text.match(/^#{1,6}\s+([^\n]+)$/);if(markdownHeading||(standalone&&standalone[1].length<=155)){const el=document.createElement(!body.hasChildNodes()&&standalone?"p":markdownHeading&&text.startsWith("### ")?"h3":"h2");if(el.tagName==="P")el.className="article-intro";inline(el,(markdownHeading||standalone)[1]);body.append(el);return}const quote=lines.every(t=>/^\\?>\s*/.test(t));const p=document.createElement(quote?"blockquote":"p");inline(p,quote?lines.map(t=>t.replace(/^\\?>\s*/,"")).join("\n"):text);body.append(p)}
if(showCover&&article.cover&&!String(article.markdown||'').includes(article.cover))addImage(article.cover,article.title);
for(const block of String(article.markdown||'').replace(/\r\n?/g,'\n').split(/\n\s*\n/)){let cursor=0;const re=/\[!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)\]\((https?:\/\/[^)\s]+)\)|!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/g;let match;while((match=re.exec(block))){addText(block.slice(cursor,match.index));addImage(safeImage(match[3])?match[3]:(match[2]||match[5]),match[1]||match[4]);cursor=re.lastIndex}addText(block.slice(cursor))}

};
