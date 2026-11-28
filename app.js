'use strict';
const $ = id => document.getElementById(id);
const escapeHtml = value => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const storageKey = 'kitchen-book.v1';
let memory = {};
try { memory = JSON.parse(localStorage.getItem(storageKey)) || {}; } catch {}
const favourites = new Set(Array.isArray(memory.favourites) ? memory.favourites : []);
const categories = ['All recipes', ...new Set(recipes.map(recipe => recipe.category))];
let category = categories[0];
let returnView = '#index';
let current = null;
function persist() {
  memory.favourites = [...favourites];
  try { localStorage.setItem(storageKey, JSON.stringify(memory)); } catch {}
}
function recipeState() {
  memory.entries ??= {};
  return memory.entries[current.slug] ??= { batch:1, checks:{}, note:'' };
}
function updateCount() { $('saved-count').textContent = favourites.size; }
function saveButton(recipe) {
  const saved = favourites.has(recipe.slug);
  return '<button class="save" data-save="'+recipe.slug+'" aria-label="'+(saved?'Remove from':'Add to')+' favourites: '+escapeHtml(recipe.title)+'" aria-pressed="'+saved+'">'+(saved?'♥':'♡')+'</button>';
}
function listRecipes() {
  const savedOnly = location.hash === '#saved';
  const query = $('search').value.trim().toLocaleLowerCase();
  const filtered = recipes.filter(r => (!savedOnly || favourites.has(r.slug)) &&
    (category === categories[0] || r.category === category) &&
    [r.title, r.summary, ...r.ingredients.map(i => i[1])].join(' ').toLowerCase().includes(query));
  $('collection-title').textContent = savedOnly ? 'Favourites' : 'Recipe index';
  $('count').textContent = filtered.length+' '+(filtered.length===1?'recipe':'recipes');
  $('filters').innerHTML = categories.map((c,i) => '<button class="chip" data-category="'+i+'" aria-pressed="'+(c===category)+'">'+escapeHtml(c)+'</button>').join('');
  $('cards').innerHTML = filtered.map(r => '<div class="card"><a href="#recipe/'+r.slug+'"><span class="category">'+escapeHtml(r.category)+'</span><h3>'+escapeHtml(r.title)+'</h3><span class="meta">'+escapeHtml(r.time)+' · '+escapeHtml(r.yieldText)+'</span></a>'+saveButton(r)+'</div>').join('');
  if (!filtered.length) {
    const noFaves = savedOnly && !favourites.size;
    $('cards').innerHTML = '<div class="empty"><p>'+(noFaves?'Tap the heart beside a recipe to keep it here.':'No recipes match your search and filters.')+'</p>'+(noFaves?'<a href="#index">Browse the recipe index</a>':'<button class="plain" data-reset>Clear filters</button>')+'</div>';
  }
}
function quantity(number) {
  const fractions = {0.125:'⅛',0.25:'¼',0.375:'⅜',0.5:'½',0.625:'⅝',0.75:'¾',0.875:'⅞'};
  const whole = Math.floor(number), part = number - whole;
  return fractions[part] ? (whole ? whole+' ' : '')+fractions[part] : String(Number(number.toFixed(3)));
}
function scaledYield(text,scale) {
  if(scale===1) return text;
  if(text==='1 three-layer cake') return scale===0.5?'Half a cake batch':'Two three-layer cakes';
  return text.replace(/\d+(?:\.\d+)?/g, digits => quantity(Number(digits)*scale));
}
function checkRow(group,index,label) {
  const id = group+index, done = recipeState().checks[id];
  return '<label class="check '+(group==='step'?'step':'')+'"><input type="checkbox" data-check="'+id+'" '+(done?'checked':'')+'><span>'+(group==='step'?'<b>Step '+(index+1)+'</b>':'')+escapeHtml(label)+'</span></label>';
}
function renderDetail() {
  const r=current, state=recipeState(), batch=state.batch;
  const ingredients=r.ingredients.map(([n,words],i)=>checkRow('ing',i,(n===null?'':quantity(n*batch)+' ')+words)).join('');
  const steps=r.steps.map((step,i)=>checkRow('step',i,step)).join('');
  $('detail').innerHTML = '<div class="detail-bar"><a href="'+returnView+'">'+(returnView==='#saved'?'Back to favourites':'Back to recipe index')+'</a><div class="tools"><button class="plain" data-print>Print recipe</button>'+saveButton(r)+'</div></div>'+
    '<div class="category">'+escapeHtml(r.category)+'</div><h1 class="detail-title">'+escapeHtml(r.title)+'</h1><p class="summary">'+escapeHtml(r.summary)+'</p><div class="detail-meta"><span>'+escapeHtml(r.time)+'</span><b>'+escapeHtml(scaledYield(r.yieldText,batch))+'</b></div>'+
    '<div class="columns"><section><h2>Ingredients</h2><label class="batch">Batch size <select id="batch">'+[[0.5,'Half'],[1,'Original'],[2,'Double']].map(([v,l])=>'<option value="'+v+'" '+(v===batch?'selected':'')+'>'+l+'</option>').join('')+'</select></label>'+ingredients+'</section>'+
    '<section><h2>Method</h2>'+steps+(r.note?'<div class="recipe-note"><strong>Kitchen note</strong>'+escapeHtml(r.note)+'</div>':'')+
    (r.source?'<p class="source"><a href="'+escapeHtml(r.source)+'">Original recipe · '+escapeHtml(new URL(r.source).hostname.replace(/^www\./,''))+'</a></p>':'')+
    '<button class="plain" data-clear>Reset checkboxes</button><div class="my-notes"><label for="recipe-note">My cooking notes</label><textarea id="recipe-note" rows="3" placeholder="What would you change next time?"></textarea><small>Saved in this browser on this device.</small></div></section></div>';
  $('recipe-note').value=state.note;
}
function route(scroll=true) {
  const hash=location.hash;
  current=recipes.find(r=>hash==='#recipe/'+r.slug)||null;
  $('detail').hidden=!current;
  $('browse').hidden=!!current;
  if(current) {
    renderDetail();
    document.title=current.title+' · The Kitchen Book';
  } else {
    returnView=hash==='#saved'?'#saved':'#index';
    $('browse').querySelector('.hero').hidden=hash==='#saved';
    listRecipes();
    document.title='The Kitchen Book · Family recipes';
  }
  updateCount();
  if(scroll) {
    $('main').focus({preventScroll:true});
    if(hash==='#index') $('collection').scrollIntoView(); else window.scrollTo(0,0);
  }
}
document.addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(!button) return;
  if(button.hasAttribute('data-save')) {
    const id=button.dataset.save;
    if(favourites.has(id)) favourites.delete(id); else favourites.add(id);
    persist(); updateCount();
    if(current) renderDetail(); else listRecipes();
    (document.querySelector('[data-save="'+id+'"]') || $('search')).focus({preventScroll:true});
  } else if(button.hasAttribute('data-category')) {
    category=categories[Number(button.dataset.category)];listRecipes();
    document.querySelector('[data-category="'+categories.indexOf(category)+'"]').focus({preventScroll:true});
  } else if(button.hasAttribute('data-reset')) {
    category=categories[0];$('search').value='';listRecipes();$('search').focus();
  } else if(button.hasAttribute('data-print')) window.print();
  else if(button.hasAttribute('data-clear')) {
    recipeState().checks={};persist();renderDetail();document.querySelector('[data-clear]').focus({preventScroll:true});
  }
});
document.addEventListener('change',event=>{
  if(event.target.id==='batch') {
    recipeState().batch=Number(event.target.value);persist();renderDetail();$('batch').focus({preventScroll:true});
  } else if(event.target.dataset.check) {
    recipeState().checks[event.target.dataset.check]=event.target.checked;persist();
  }
});
$('search').addEventListener('input',listRecipes);
document.addEventListener('input',event=>{
  if(event.target.id==='recipe-note'){recipeState().note=event.target.value;persist();}
});
document.querySelector('.saved-nav').addEventListener('click',()=>{category=categories[0];$('search').value='';if(location.hash==='#saved')listRecipes();});
window.addEventListener('hashchange',()=>route());
route(false);
