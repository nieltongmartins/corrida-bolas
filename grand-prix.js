// Calendário de 2025, na ordem das etapas da referência enviada.
// Traçados originais em planta, aproximados a partir dos contornos de referência;
// medidas, desníveis, larguras, localização da largada e esteiras são adaptados
// ao simulador de esferas, não uma reprodução topográfica ou licenciada.
const metadata=[
 ['melbourne','Melbourne — Albert Park','Austrália','🇦🇺','GP da Austrália'],
 ['shanghai','Xangai — Shanghai','China','🇨🇳','GP da China'],
 ['suzuka','Suzuka','Japão','🇯🇵','GP do Japão'],
 ['sakhir','Sakhir — Bahrein','Bahrein','🇧🇭','GP do Bahrein'],
 ['jeddah','Jeddah','Arábia Saudita','🇸🇦','GP da Arábia Saudita'],
 ['miami','Miami','Estados Unidos','🇺🇸','GP de Miami'],
 ['imola','Imola','Itália','🇮🇹','GP da Emília-Romanha'],
 ['monaco','Mônaco','Mônaco','🇲🇨','GP de Mônaco'],
 ['barcelona','Barcelona-Catalunha','Espanha','🇪🇸','GP da Espanha'],
 ['montreal','Montreal — Gilles Villeneuve','Canadá','🇨🇦','GP do Canadá'],
 ['spielberg','Spielberg — Red Bull Ring','Áustria','🇦🇹','GP da Áustria'],
 ['silverstone','Silverstone','Reino Unido','🇬🇧','GP da Grã-Bretanha'],
 ['spa','Spa-Francorchamps','Bélgica','🇧🇪','GP da Bélgica'],
 ['hungaroring','Hungaroring','Hungria','🇭🇺','GP da Hungria'],
 ['zandvoort','Zandvoort','Países Baixos','🇳🇱','GP dos Países Baixos'],
 ['monza','Monza','Itália','🇮🇹','GP da Itália'],
 ['baku','Baku','Azerbaijão','🇦🇿','GP do Azerbaijão'],
 ['marina-bay','Marina Bay','Singapura','🇸🇬','GP de Singapura'],
 ['austin','Austin — Circuit of the Americas','Estados Unidos','🇺🇸','GP dos Estados Unidos'],
 ['mexico-city','Cidade do México','México','🇲🇽','GP da Cidade do México'],
 ['interlagos','Interlagos','Brasil','🇧🇷','GP de São Paulo'],
 ['las-vegas','Las Vegas','Estados Unidos','🇺🇸','GP de Las Vegas'],
 ['lusail','Lusail','Catar','🇶🇦','GP do Catar'],
 ['yas-marina','Yas Marina','Emirados Árabes Unidos','🇦🇪','GP de Abu Dhabi']
];
const ALIASES={melbourne:'Albert Park Australia',shanghai:'Xangai Shanghai',sakhir:'Bahrain',jeddah:'Saudi Arabia Jidá',monaco:'Monte Carlo Monte-Carlo',montreal:'Montréal Canadá Canada',spielberg:'Red Bull Ring Austria',silverstone:'Great Britain UK England Inglaterra',spa:'Belgium Bélgica Francorchamps',hungaroring:'Budapeste Hungary',zandvoort:'Holanda Netherlands',baku:'Azerbaijan',
 'marina-bay':'Singapore Singapura',austin:'COTA Estados Unidos USA Texas', 'mexico-city':'Mexico City CDMX Autódromo Hermanos Rodríguez',interlagos:'São Paulo Brazil Autódromo José Carlos Pace', 'las-vegas':'Las Vegas Strip USA',lusail:'Losail Qatar', 'yas-marina':'Abu Dhabi United Arab Emirates UAE'};
export const GP_CALENDAR=metadata.map(([id,name,country,flag,grandPrix],i)=>({id,name,country,flag,grandPrix,series:'gp2025',round:i+1,aliases:ALIASES[id]||''}));
export const GP_METADATA=Object.fromEntries(GP_CALENDAR.map(c=>[c.id,c]));
// Pontos em coordenadas locais (eixo Z para baixo). O primeiro ponto está
// em uma reta de cronometragem; as curvas são arredondadas pelo motor.
const layouts=[
 {id:'melbourne',theme:'city',height:48,length:1050,shape:[[378,333],[413,333],[417,320],[431,325],[443,306],[413,293],[396,293],[386,301],[368,302],[355,294],[346,280],[343,270],[329,261],[316,263],[305,272],[299,286],[296,299],[307,310],[302,320],[314,325],[341,325],[351,333]]},
 {id:'shanghai',theme:'city',height:52,length:1250,shape:[[515,331],[566,331],[580,327],[583,319],[577,313],[568,317],[570,325],[527,325],[523,318],[530,312],[540,311],[539,304],[533,298],[535,283],[544,276],[566,272],[576,267],[558,263],[540,264],[530,270],[520,269],[517,260],[524,252],[531,249],[524,243],[514,246],[507,261],[488,325],[458,325],[452,331]]},
 // O "8" cruza em níveis distintos graças ao perfil de descida e aos apoios
 // de viaduto. A separação vertical é validada em testes.
 {id:'suzuka',theme:'mountain',height:64,length:1320,overpass:true,shape:[[714,314],[737,332],[746,326],[734,307],[718,290],[703,276],[692,277],[678,290],[661,298],[644,291],[624,285],[608,274],[601,266],[609,260],[618,265],[626,279],[641,285],[650,278],[658,267],[657,283],[664,302],[676,296],[688,286],[697,287],[705,294],[702,304]]},
 {id:'sakhir',theme:'desert',height:47,length:1120,shape:[[818,328],[871,328],[879,320],[853,280],[841,262],[831,272],[829,282],[844,297],[849,306],[841,309],[784,306],[790,299],[806,303],[822,303],[817,295],[806,286],[805,277],[790,265],[779,255],[775,268],[772,303],[768,315],[767,328]]},
 {id:'jeddah',theme:'city',height:61,length:1390,shape:[[337,442],[358,425],[378,401],[406,387],[425,378],[423,391],[411,408],[394,420],[384,419],[371,428],[367,436],[354,443],[345,457],[332,463],[320,463],[304,477],[297,472],[310,461],[325,456]]},
 {id:'miami',theme:'city',height:48,length:1170,shape:[[492,467],[541,459],[569,453],[574,445],[565,439],[552,444],[537,446],[514,447],[497,441],[499,430],[508,425],[518,422],[540,429],[549,421],[561,425],[572,421],[579,408],[568,410],[548,415],[522,415],[504,421],[479,434],[452,448],[462,453],[453,461],[449,476]]},
 {id:'imola',theme:'mountain',height:54,length:1130,shape:[[670,406],[706,406],[735,394],[740,400],[726,409],[710,426],[695,435],[661,436],[651,442],[649,451],[655,464],[651,473],[627,471],[603,477],[612,467],[620,459],[617,449],[625,425],[633,414],[647,407]]},
 {id:'barcelona',theme:'mountain',height:52,length:1080,shape:[[362,603],[422,603],[431,596],[429,585],[422,584],[423,574],[412,565],[405,568],[407,576],[416,585],[417,591],[404,586],[382,574],[370,565],[359,572],[347,587],[343,595],[327,594],[319,591],[317,583],[338,582],[345,576],[340,568],[325,563],[308,564],[299,573],[298,584],[306,591],[309,603]]},
 {id:'montreal',theme:'mountain',height:46,length:1040,shape:[[498,590],[532,604],[563,617],[585,622],[575,616],[561,605],[549,591],[552,584],[541,574],[526,564],[511,560],[505,564],[490,556],[477,555],[469,560],[460,558],[449,564],[458,570],[473,578]]},
 {id:'spielberg',theme:'mountain',height:46,length:980,shape:[[630,552],[674,551],[684,548],[681,558],[673,564],[650,566],[642,573],[644,581],[657,592],[674,579],[695,572],[727,566],[738,585],[725,595],[673,622],[654,607],[629,584],[615,566],[603,558]]},
 {id:'silverstone',theme:'mountain',height:56,length:1260,shape:[[837,559],[871,566],[886,572],[883,580],[873,589],[869,597],[877,603],[871,611],[832,601],[814,594],[811,580],[806,573],[818,566],[809,565],[799,576],[791,590],[781,609],[785,614],[797,614],[792,622],[776,618],[764,601],[756,578],[764,571],[787,558],[800,558],[810,549],[822,556]]},
 {id:'hungaroring',theme:'mountain',height:46,length:1050,shape:[[505,765],[530,766],[535,756],[542,749],[552,743],[551,735],[542,730],[549,720],[560,717],[564,697],[558,692],[549,699],[544,707],[523,712],[506,718],[500,728],[491,729],[491,701],[484,688],[480,692],[481,751],[485,763],[492,763],[492,748],[499,744],[501,753],[499,762]]},
 {id:'zandvoort',theme:'mountain',height:44,length:1150,shape:[[688,720],[701,707],[708,695],[708,686],[696,683],[690,689],[690,709],[685,715],[673,711],[655,718],[634,715],[626,711],[628,703],[644,700],[646,694],[637,688],[629,690],[618,700],[610,710],[611,719],[628,728],[646,724],[658,729],[670,730],[686,726],[679,740],[670,759],[674,766],[681,761],[692,741]]},
 {id:'monza',theme:'mountain',height:51,length:1180,shape:[[843,765],[885,765],[894,760],[895,751],[883,749],[834,749],[827,746],[818,747],[807,737],[791,720],[777,699],[768,698],[756,703],[769,727],[772,749],[783,763],[805,766],[812,762],[820,766]]},
 {id:'baku',theme:'city',height:61,length:1260,shape:[[394,893],[430,911],[439,892],[406,873],[399,885],[363,869],[351,871],[339,865],[344,856],[336,851],[342,848],[322,837],[309,841],[296,853],[301,875],[316,871],[330,879],[338,871],[357,883],[370,883]]},
 {id:'marina-bay',theme:'city',height:52,length:1190,shape:[[533,861],[558,861],[569,858],[561,833],[561,825],[570,825],[575,835],[577,855],[583,881],[578,888],[551,888],[547,880],[538,880],[535,886],[515,886],[508,879],[493,875],[484,882],[474,911],[459,900],[456,888],[450,881],[460,858],[466,850],[480,858],[490,843],[509,852]]},
 {id:'austin',theme:'mountain',height:65,length:1310,shape:[[645,872],[680,896],[683,878],[690,874],[696,878],[698,896],[705,879],[712,874],[719,880],[719,902],[737,910],[730,884],[726,848],[719,860],[715,865],[705,867],[697,862],[685,865],[677,870],[667,866],[660,856],[647,857],[639,850],[638,845],[630,840],[603,847],[621,859]]},
 {id:'mexico-city',theme:'city',height:49,length:1130,shape:[[810,856],[873,831],[879,841],[879,863],[873,885],[882,897],[876,910],[869,895],[862,884],[854,879],[844,882],[834,877],[819,882],[790,886],[780,877],[772,883],[757,881],[760,870],[774,869]]},
 {id:'las-vegas',theme:'city',height:57,length:1260,shape:[[521,1054],[570,1054],[578,1048],[578,1000],[562,980],[562,987],[567,996],[556,1001],[495,1001],[495,989],[485,980],[473,982],[472,1010],[459,1017],[450,1031],[471,1044],[490,1053]]},
 {id:'lusail',theme:'desert',height:52,length:1080,shape:[[671,1055],[723,1055],[728,1049],[708,1027],[704,1017],[723,998],[715,982],[702,981],[691,998],[683,1010],[671,1016],[665,1010],[669,993],[659,978],[650,983],[650,1006],[644,1008],[631,987],[618,991],[626,1016],[640,1029],[635,1036],[626,1044],[628,1054]]},
 {id:'yas-marina',theme:'desert',height:55,length:1190,shape:[[852,1010],[905,1041],[910,1047],[891,1047],[863,1040],[853,1044],[848,1052],[828,1053],[829,1000],[812,1005],[809,1032],[799,1030],[796,1019],[787,1019],[778,1031],[774,1051],[766,1055],[756,1050],[765,1033],[778,1015],[796,1003],[819,990],[825,989]]}
];
function convert({id,shape,length,height,theme,overpass=false}){
 const meta=GP_METADATA[id],perimeter=shape.reduce((sum,p,i)=>sum+Math.hypot(p[0]-shape[(i+1)%shape.length][0],p[1]-shape[(i+1)%shape.length][1]),0);
 const k=length/perimeter,cx=(Math.min(...shape.map(p=>p[0]))+Math.max(...shape.map(p=>p[0])))/2,cz=(Math.min(...shape.map(p=>p[1]))+Math.max(...shape.map(p=>p[1])))/2;
 const points=shape.map(([x,z])=>[Math.round((x-cx)*k*1000)/1000,Math.round((z-cz)*k*1000)/1000]);
 // Desnível adaptado para rolagem por gravidade; o retorno mecânico fica
 // antes da linha de cronometragem. Escapes em setores largos.
 return {...meta,tag:meta.grandPrix+' · '+meta.country,theme,points,coordinateScale:1,height,liftStart:.83,roadWidth:7.2,escape:[[.19,.235],[.46,.51],[.67,.715]],cameras:Array.from({length:24},(_,i)=>(i+.4)/24),...(overpass?{overpass:true}:{})};
}
export const GP_LAYOUTS=layouts.map(convert);
export function trackLabel(c){const m=GP_METADATA[c.id];return m?m.flag+' '+c.name+' · '+m.country:c.name}
export function trackGroups(tracks){
 const order=new Map(GP_CALENDAR.map(c=>[c.id,c.round]));
 const gp=tracks.filter(c=>order.has(c.id)).sort((a,b)=>order.get(a.id)-order.get(b.id));
 const originals=tracks.filter(c=>!order.has(c.id)&&!c.id.startsWith('custom-'));
 const custom=tracks.filter(c=>c.id.startsWith('custom-')).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
 return [{id:'gp',label:'Grandes Prêmios · 2025',tracks:gp},{id:'original',label:'Circuitos originais Arena',tracks:originals},{id:'custom',label:'Meus circuitos personalizados',tracks:custom}];
}
