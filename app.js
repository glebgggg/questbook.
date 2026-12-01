const $ = id => document.getElementById(id);
const dayKey = () => new Date().toLocaleDateString('en-CA');
const STORAGE = 'questbook-v1';
const DEFAULTS = [
  {id:crypto.randomUUID(),name:'Пробуждение героя',desc:'Встать, заправить кровать и начать день',xp:10,done:false},
  {id:crypto.randomUUID(),name:'Тренировка характеристик',desc:'Размяться или прогуляться',xp:25,done:false},
  {id:crypto.randomUUID(),name:'Знания древних',desc:'Почитать или поучиться 20 минут',xp:25,done:false},
  {id:crypto.randomUUID(),name:'Порядок в лагере',desc:'Навести порядок вокруг себя',xp:10,done:false}
];
let data = load();
function load(){
  try{
    const saved=JSON.parse(localStorage.getItem(STORAGE));
    if(!saved) return {day:dayKey(),quests:DEFAULTS,totalXp:0,streak:0,lastCompletedDay:''};
    if(saved.day!==dayKey()){
      return {...saved,day:dayKey(),quests:DEFAULTS.map(q=>({...q,id:crypto.randomUUID()}))};
    }
    return saved;
  }catch{return {day:dayKey(),quests:DEFAULTS,totalXp:0,streak:0,lastCompletedDay:''};}
}
function save(){localStorage.setItem(STORAGE,JSON.stringify(data));}
function earnedToday(){return data.quests.filter(q=>q.done).reduce((s,q)=>s+q.xp,0);}
function totalEarned(){return data.totalXp+earnedToday();}
function level(){return Math.floor(totalEarned()/100)+1;}
function toast(msg){$('toast').textContent=msg;$('toast').classList.add('show');setTimeout(()=>$('toast').classList.remove('show'),1800);}
function render(){
  $('today').textContent=new Intl.DateTimeFormat('ru-RU',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(new Date()).toUpperCase();
  const list=$('questList');list.replaceChildren();
  if(!data.quests.length){const e=document.createElement('div');e.className='empty';e.textContent='Пока нет квестов. Добавь первое поручение!';list.append(e);}
  data.quests.forEach(q=>{
    const card=document.createElement('article');card.className='quest'+(q.done?' done':'');
    const check=document.createElement('input');check.type='checkbox';check.className='quest-check';check.checked=q.done;check.setAttribute('aria-label','Отметить квест выполненным');
    check.addEventListener('change',()=>toggle(q.id));
    const main=document.createElement('div');main.className='quest-main';
    const name=document.createElement('div');name.className='quest-name';name.textContent=q.name;
    const desc=document.createElement('div');desc.className='quest-desc';desc.textContent=q.desc||'Поручение героя';
    const meta=document.createElement('div');meta.className='quest-meta';
    const xp=document.createElement('span');xp.className='quest-xp';xp.textContent='+'+q.xp+' XP';
    const diff=document.createElement('span');diff.className='quest-difficulty';diff.textContent=q.xp>=100?'EPIC':q.xp>=50?'HARD':q.xp>=25?'NORMAL':'EASY';
    meta.append(xp,diff);main.append(name,desc,meta);
    const del=document.createElement('button');del.className='delete-btn';del.type='button';del.textContent='×';del.setAttribute('aria-label','Удалить квест');del.addEventListener('click',()=>removeQuest(q.id));
    card.append(check,main,del);list.append(card);
  });
  const done=data.quests.filter(q=>q.done).length,total=data.quests.length,pct=total?Math.round(done/total*100):0;
  const xp=totalEarned(),lvl=level(),inLevel=xp%100;
  $('level').textContent=String(lvl).padStart(2,'0');$('xpText').textContent=`${inLevel} / 100 XP`;$('xpBar').style.width=inLevel+'%';
  $('totalXp').textContent=xp;$('completedCount').textContent=`${done} / ${total}`;$('streak').textContent=data.streak+' ДН.';
  $('dayPercent').textContent=pct+'%';$('dayBar').style.width=pct+'%';
  $('dayMessage').textContent=pct===100?'Все квесты выполнены! Ты легенда этого дня.':pct>=50?'Отличный темп, герой. Продолжай!':'Каждый маленький шаг приближает победу.';
  $('rank').textContent=lvl>=10?'ЛЕГЕНДА':lvl>=5?'ВЕТЕРАН':lvl>=3?'ИСКАТЕЛЬ':'НОВИЧОК';
  if(xp>=100){$('achievementTitle').textContent='МАСТЕР ПРИВЫЧЕК';$('achievementText').textContent='Ты накопил 100 XP. Продолжай прокачку!';}
  else if(done>0){$('achievementTitle').textContent='ПЕРВЫЙ ШАГ';$('achievementText').textContent='Ты уже выполнил квест. Так держать!';}
  else{$('achievementTitle').textContent='ПЕРВЫЙ ШАГ';$('achievementText').textContent='Выполни первый квест, чтобы получить значок.';}
}
function toggle(id){
  const q=data.quests.find(x=>x.id===id);if(!q)return;
  q.done=!q.done;
  if(q.done){toast('КВЕСТ ЗАВЕРШЁН! +'+q.xp+' XP');}
  save();render();
}
function removeQuest(id){data.quests=data.quests.filter(q=>q.id!==id);save();render();toast('КВЕСТ УДАЛЁН');}
$('addForm').addEventListener('submit',e=>{
  e.preventDefault();const name=$('questName').value.trim();if(!name)return;
  data.quests.push({id:crypto.randomUUID(),name,desc:$('questDesc').value.trim(),xp:Number($('questDifficulty').value),done:false});
  $('addForm').reset();save();render();toast('НОВЫЙ КВЕСТ ДОБАВЛЕН!');
});
$('questDifficulty').value='25';
save();render();
if('serviceWorker' in navigator && location.protocol!=='file:'){navigator.serviceWorker.register('./sw.js').catch(()=>{});}
