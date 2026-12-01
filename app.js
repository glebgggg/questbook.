const $ = id => document.getElementById(id);
const dayKey = (date = new Date()) => {
  const y = date.getFullYear(), m = String(date.getMonth()+1).padStart(2,'0'), d = String(date.getDate()).padStart(2,'0');
  return `${y}-${m}-${d}`;
};
const shiftDay = (key, amount) => { const [y,m,d]=key.split('-').map(Number); const date=new Date(y,m-1,d); date.setDate(date.getDate()+amount); return dayKey(date); };
const STORAGE = 'questbook-v2';
const OLD_STORAGE = 'questbook-v1';
const makeId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
const DEFAULTS = [
  {name:'Пробуждение героя',desc:'Встать, заправить кровать и начать день',xp:10},
  {name:'Тренировка характеристик',desc:'Размяться или прогуляться',xp:25},
  {name:'Знания древних',desc:'Почитать или поучиться 20 минут',xp:25},
  {name:'Порядок в лагере',desc:'Навести порядок вокруг себя',xp:10}
].map(q=>({...q,id:makeId(),done:false,durationMinutes:0,startedAt:null,expiredNotified:false}));
function initialData(){return {version:2,day:dayKey(),quests:DEFAULTS,totalXp:0,streak:0,bestStreak:0,lastCompletedDay:'',activeDays:[],history:{}};}
function load(){
  try{
    const current=JSON.parse(localStorage.getItem(STORAGE));
    if(current && current.version===2) return normalize(current);
    const old=JSON.parse(localStorage.getItem(OLD_STORAGE));
    if(old){
      const migrated={...old,version:2,totalXp:Number(old.totalXp||0),streak:Number(old.streak||0),bestStreak:Number(old.streak||0),activeDays:[],history:{}};
      if(old.quests?.some(q=>q.done)){migrated.totalXp+=old.quests.filter(q=>q.done).reduce((s,q)=>s+Number(q.xp||0),0);migrated.activeDays=[old.day||dayKey()];migrated.history[old.day||dayKey()]=true;migrated.lastCompletedDay=old.day||dayKey();}
      migrated.day=old.day||dayKey();
      if(migrated.day!==dayKey()){migrated.quests=DEFAULTS.map(q=>({...q,id:makeId()}));migrated.day=dayKey();}
      return normalize(migrated);
    }
    return initialData();
  }catch{return initialData();}
}
function normalize(d){
  d.quests=Array.isArray(d.quests)?d.quests.map(q=>({durationMinutes:0,startedAt:null,expiredNotified:false,...q,done:!!q.done})):[];
  d.totalXp=Number(d.totalXp||0);d.streak=Number(d.streak||0);d.bestStreak=Number(d.bestStreak||d.streak||0);d.activeDays=Array.isArray(d.activeDays)?d.activeDays:[];d.history=d.history||{};d.lastCompletedDay=d.lastCompletedDay||'';
  if(d.day!==dayKey()){
    d.day=dayKey();d.quests=DEFAULTS.map(q=>({...q,id:makeId()}));
    if(d.lastCompletedDay!==shiftDay(dayKey(),-1)) d.streak=0;
  }
  return d;
}
let data=load();
function save(){localStorage.setItem(STORAGE,JSON.stringify(data));}
function earnedToday(){return data.quests.filter(q=>q.done).reduce((s,q)=>s+Number(q.xp||0),0);}
function level(){return Math.floor(data.totalXp/100)+1;}
function toast(msg){$('toast').textContent=msg;$('toast').classList.add('show');setTimeout(()=>$('toast').classList.remove('show'),2100);}
function formatRemaining(ms){const sec=Math.max(0,Math.ceil(ms/1000));const h=Math.floor(sec/3600),m=Math.floor((sec%3600)/60),s=sec%60;return h?`${h}ч ${String(m).padStart(2,'0')}м`:m?`${m}м ${String(s).padStart(2,'0')}с`:`${s}с`;}
function updateStreak(){
  const today=dayKey();
  if(data.history[today]) return;
  const yesterday=shiftDay(today,-1);
  data.streak=data.lastCompletedDay===yesterday?data.streak:0;
  data.streak+=1;data.bestStreak=Math.max(data.bestStreak||0,data.streak);data.lastCompletedDay=today;data.history[today]=true;
  data.activeDays=[...new Set([...data.activeDays,today])].sort().slice(-400);
}
function notify(title,body){
  if(!('Notification' in window)||Notification.permission!=='granted') return;
  const options={body,icon:'./icon.svg',tag:`questbook-${title}-${Date.now()}`};
  if('serviceWorker' in navigator){navigator.serviceWorker.ready.then(reg=>reg.showNotification(title,options)).catch(()=>new Notification(title,options));}
  else new Notification(title,options);
}
function render(){
  $('today').textContent=new Intl.DateTimeFormat('ru-RU',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(new Date()).toUpperCase();
  const list=$('questList');list.replaceChildren();
  if(!data.quests.length){const e=document.createElement('div');e.className='empty';e.textContent='Пока нет квестов. Добавь первое поручение!';list.append(e);}
  data.quests.forEach(q=>{
    const card=document.createElement('article');card.className='quest'+(q.done?' done':'');
    const check=document.createElement('input');check.type='checkbox';check.className='quest-check';check.checked=q.done;check.setAttribute('aria-label','Отметить квест выполненным');check.addEventListener('change',()=>toggle(q.id));
    const main=document.createElement('div');main.className='quest-main';
    const name=document.createElement('div');name.className='quest-name';name.textContent=q.name;
    const desc=document.createElement('div');desc.className='quest-desc';desc.textContent=q.desc||'Поручение героя';
    const meta=document.createElement('div');meta.className='quest-meta';
    const xp=document.createElement('span');xp.className='quest-xp';xp.textContent='+'+q.xp+' XP';
    const diff=document.createElement('span');diff.className='quest-difficulty';diff.textContent=q.xp>=100?'EPIC':q.xp>=50?'HARD':q.xp>=25?'NORMAL':'EASY';meta.append(xp,diff);main.append(name,desc,meta);
    if(q.durationMinutes>0&&!q.done){
      const timer=document.createElement('div');timer.className='timer-line';
      const label=document.createElement('span');label.className='timer-text';
      if(q.startedAt){const left=q.startedAt+q.durationMinutes*60000-Date.now();label.textContent=left>0?'ОСТАЛОСЬ: '+formatRemaining(left):'ВРЕМЯ ВЫШЛО';label.classList.toggle('timer-expired',left<=0);}
      else label.textContent=`ЛИМИТ: ${q.durationMinutes} МИН`;
      const action=document.createElement('button');action.type='button';action.className='timer-btn';action.textContent=q.startedAt?'СБРОСИТЬ':'СТАРТ';action.addEventListener('click',()=>toggleTimer(q.id));timer.append(label,action);main.append(timer);
    }
    const del=document.createElement('button');del.className='delete-btn';del.type='button';del.textContent='×';del.setAttribute('aria-label','Удалить квест');del.addEventListener('click',()=>removeQuest(q.id));
    card.append(check,main,del);list.append(card);
  });
  const done=data.quests.filter(q=>q.done).length,total=data.quests.length,pct=total?Math.round(done/total*100):0;
  const lvl=level(),inLevel=data.totalXp%100;
  $('level').textContent=String(lvl).padStart(2,'0');$('xpText').textContent=`${inLevel} / 100 XP`;$('xpBar').style.width=inLevel+'%';
  $('totalXp').textContent=data.totalXp;$('completedCount').textContent=`${done} / ${total}`;$('streak').textContent=data.streak+' ДН.';$('bestStreak').textContent=(data.bestStreak||0)+' ДН.';
  $('streakNote').textContent=data.history[dayKey()]?'🔥 Серия сохранена! Сегодня ты уже выполнил квест.':data.streak?`Текущая серия: ${data.streak} дн. Выполни квест сегодня, чтобы продолжить!`:'Выполни хотя бы один квест сегодня, чтобы начать серию!';
  $('dayPercent').textContent=pct+'%';$('dayBar').style.width=pct+'%';
  $('dayMessage').textContent=pct===100?'Все квесты выполнены! Ты легенда этого дня.':pct>=50?'Отличный темп, герой. Продолжай!':'Каждый маленький шаг приближает победу.';
  $('rank').textContent=lvl>=10?'ЛЕГЕНДА':lvl>=5?'ВЕТЕРАН':lvl>=3?'ИСКАТЕЛЬ':'НОВИЧОК';
  if(data.streak>=7){$('achievementTitle').textContent='НЕПОБЕДИМАЯ СЕРИЯ';$('achievementText').textContent=`Ты держишь серию ${data.streak} дней подряд!`;}else if(data.totalXp>=100){$('achievementTitle').textContent='МАСТЕР ПРИВЫЧЕК';$('achievementText').textContent='Ты накопил 100 XP. Продолжай прокачку!';}else if(done>0){$('achievementTitle').textContent='ПЕРВЫЙ ШАГ';$('achievementText').textContent='Ты уже выполнил квест. Так держать!';}else{$('achievementTitle').textContent='ПЕРВЫЙ ШАГ';$('achievementText').textContent='Выполни первый квест, чтобы получить значок.';}
  updateNotificationStatus();
}
function toggle(id){
  const q=data.quests.find(x=>x.id===id);if(!q||q.done)return;
  q.done=true;q.startedAt=null;data.totalXp+=Number(q.xp||0);
  const hadToday=!!data.history[dayKey()];updateStreak();
  toast('КВЕСТ ЗАВЕРШЁН! +'+q.xp+' XP'+(!hadToday?' · СЕРИЯ ПРОДОЛЖЕНА!':''));save();render();
}
function toggleTimer(id){const q=data.quests.find(x=>x.id===id);if(!q)return;q.startedAt=q.startedAt?null:Date.now();q.expiredNotified=false;save();render();if(q.startedAt)toast('ТАЙМЕР ЗАПУЩЕН!');}
function removeQuest(id){data.quests=data.quests.filter(q=>q.id!==id);save();render();toast('КВЕСТ УДАЛЁН');}
function checkTimers(){let changed=false;for(const q of data.quests){if(q.startedAt&&!q.done){const end=q.startedAt+q.durationMinutes*60000;if(Date.now()>=end&&!q.expiredNotified){q.expiredNotified=true;changed=true;notify('Время квеста вышло!',`Пора завершить: ${q.name}`);toast('ВРЕМЯ ВЫШЛО: '+q.name);}}}if(changed)save();render();}
function updateNotificationStatus(){if(!('Notification' in window)){$('notifyStatus').textContent='Уведомления не поддерживаются этим браузером';$('notifyBtn').disabled=true;return;}const p=Notification.permission;$('notifyStatus').textContent=p==='granted'?'Статус: уведомления разрешены':p==='denied'?'Статус: запрещены в настройках браузера':'Статус: не включены';$('notifyBtn').textContent=p==='granted'?'ВКЛЮЧЕНЫ':'РАЗРЕШИТЬ';$('notifyBtn').disabled=p==='granted';}
$('notifyBtn').addEventListener('click',async()=>{if(!('Notification'in window))return;const p=await Notification.requestPermission();updateNotificationStatus();if(p==='granted'){toast('УВЕДОМЛЕНИЯ ВКЛЮЧЕНЫ');notify('QUESTBOOK','Уведомления готовы к работе!');}else toast('РАЗРЕШЕНИЕ НЕ ПОЛУЧЕНО');});
$('addForm').addEventListener('submit',e=>{e.preventDefault();const name=$('questName').value.trim();if(!name)return;const duration=Math.max(0,Math.min(1440,Number($('questDuration').value)||0));data.quests.push({id:makeId(),name,desc:$('questDesc').value.trim(),xp:Number($('questDifficulty').value),done:false,durationMinutes:duration,startedAt:null,expiredNotified:false});$('addForm').reset();$('questDifficulty').value='25';save();render();toast('НОВЫЙ КВЕСТ ДОБАВЛЕН!');});
// Catch a day change even if the app remains open across midnight.
function rollDayIfNeeded(){if(data.day===dayKey())return;data.day=dayKey();data.quests=DEFAULTS.map(q=>({...q,id:makeId()}));if(data.lastCompletedDay!==shiftDay(dayKey(),-1))data.streak=0;save();render();}
save();render();setInterval(()=>{rollDayIfNeeded();checkTimers();},1000);
if('serviceWorker'in navigator&&location.protocol!=='file:'){navigator.serviceWorker.register('./sw.js').catch(()=>{});}
