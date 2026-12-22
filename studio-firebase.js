// Only public web configuration is accepted. No server credential belongs in this app.
const keys=['apiKey','authDomain','databaseURL','projectId','appId'];
export function firebaseConfig(raw){
 if(!raw||typeof raw!=='object')throw Error('Cole o objeto JSON da configuração Web.');
 const c=Object.fromEntries(keys.map(k=>[k,String(raw[k]||'').trim()]));
 if(keys.some(k=>!c[k]))throw Error('Informe apiKey, authDomain, databaseURL, projectId e appId.');
 const u=new URL(c.databaseURL);
 if(u.protocol!=='https:'||!(/^[a-z0-9-]+\.(firebaseio\.com|[a-z0-9-]+\.firebasedatabase\.app)$/i.test(u.hostname))||u.pathname!=='/'||u.search||u.hash||u.username||u.password)throw Error('Use o endereço HTTPS original do Realtime Database.');
 return c;
}
export function parseFirebaseConfig(text){
 try{return firebaseConfig(JSON.parse(text))}catch{}
 const raw={};for(const k of keys){const m=String(text).match(new RegExp('(?:["\']?'+k+'["\']?)\\s*:\\s*(["\'])([^"\']+)\\1'));if(m)raw[k]=m[2]}
 return firebaseConfig(raw);
}
export function connectionError(e){
 if(e?.code==='auth/operation-not-allowed')return 'Ative o provedor Anônimo em Authentication.';
 if(e?.code==='auth/invalid-api-key'||e?.code==='auth/api-key-not-valid')return 'Confira a apiKey pública da aplicação Web.';
 if(/permission.denied/i.test(e?.message||''))return 'Acesso negado. Publique as regras do banco Marble Ball e confira o pareamento.';
 return e?.message||'Não foi possível conectar ao Firebase.';
}
export async function connectFirebase(raw,role='host'){
 const cfg=firebaseConfig(raw),base='https://www.gstatic.com/firebasejs/10.14.1/';
 const [a,u,d]=await Promise.all([import(base+'firebase-app.js'),import(base+'firebase-auth.js'),import(base+'firebase-database.js')]);
 const name='marble-'+cfg.projectId+'-'+role;
 const app=a.getApps().find(x=>x.name===name)||a.initializeApp(cfg,name);
 const auth=u.getAuth(app);await u.setPersistence(auth,u.browserSessionPersistence);await auth.authStateReady();
 const user=auth.currentUser||(await u.signInAnonymously(auth)).user;
 return {uid:user.uid,db:d.getDatabase(app,cfg.databaseURL),...d};
}

// .info is a virtual client-side node, not a regular server-side data path.
export function readServerOffset(client){
 return new Promise((resolve,reject)=>client.onValue(client.ref(client.db,'.info/serverTimeOffset'),s=>resolve(Number(s.val())||0),reject,{onlyOnce:true}));
}

export async function createRemoteRoom(client,room,clock=Date.now){
 const offset=await readServerOffset(client),expires=Math.round(clock()+offset)+8*3600000-30000;
 await client.set(client.ref(client.db,'marbleRooms/'+room),{owner:client.uid,expires,online:false});
 return {offset,expires};
}
