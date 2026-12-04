window.templeArticleReady=(async()=>{
await window.templeReady;
const id=document.querySelector('meta[name="temple-article-id"]')?.content||new URLSearchParams(location.search).get("id")||"";
const cms=window.templeCMS;const entries=cms?cms.posts.map(p=>[p.path,{title:p.title,markdown:p.body,cover:p.cover,kind:p.kind,date:p.date}]):Object.entries(window.templeArticles||{});
const item=entries.find(([path])=>path.split("/").pop().replace(/\.html$/,"")===id);
const body=document.querySelector("#article-body"),heading=document.querySelector("#article-title");
if(!item){heading.textContent="लेख उपलब्ध नाही";body.textContent="कृपया बातम्या किंवा इतिहास विभागातून लेख निवडा.";return}
const [path,article]=item;heading.textContent=article.title;document.title=article.title+" | श्री खंडोबा देवस्थान ट्रस्ट";
const months=["जानेवारी","फेब्रुवारी","मार्च","एप्रिल","मे","जून","जुलै","ऑगस्ट","सप्टेंबर","ऑक्टोबर","नोव्हेंबर","डिसेंबर"];const [,year,month]=path.split("/");document.querySelector("#article-date").textContent=(article.date||months[Number(month)-1]+" "+year)+" • "+(article.kind==="news"?"बातमी":article.kind==="page"?"माहिती":"संग्रहित लेख");
window.templeRenderArticle(body,article,!!cms);
const related=archive.filter(r=>articleURL(r[3])!=="lekh-"+encodeURIComponent(id)+".html").slice(0,3);window.templeBuildCards?.("#related-articles",related,true);
})();