"use strict";
// Игорь и вино: что за бутылка, к чему она, сколько живёт открытой. Всё из справочников и с сайтов виноделен, ничего не придумано.
// Шкалы плотности, кислинки и терпкости (0–5) — winefolly.com, истории сортов — Википедия, местные вина — сайты самих виноделен.

// ---------- СОРТА ----------
// ключ|имя|цвет|плотность|кислинка|терпкость|запахи|родина|к чему|что скажет Игорь|как пишут на ценниках|источники
const GRAPE = {}, PLACE = {}, LINE = (t) => t.trim().split("\n").map((l) => l.split("|")), NUM = (x) => (x === "" || x === "?" ? null : +x);
// «saperavi*70 madrasa*30» → сорта и их доли
const MIX = (s) => { const l = (s || "").split(" ").filter(Boolean).map((x) => x.split("*")); return { g: l.map((x) => x[0]), pc: Object.fromEntries(l.filter((x) => x[1]).map((x) => [x[0], +x[1]])) }; };
for (const [k, n, c, b, a, t, ar, home, tags, say, sp, src] of LINE(`
cab|Каберне Совиньон|к|5|4|4|чёрная смородина, чёрная вишня, зелёный перец|Бордо, Франция|steak lamb cheese|Ребёнок Каберне Фран и белого Совиньон Блана. Родители скромные, а вырос вышибала.|cabernet sauvignon;cabernet sauvingnon;cabernet savignon;cabernet savin;cabernet;cabarnet;cabernet sovinyon;caberne;cabenet;cab sauvignon;cab sauv;c sauvignon;kaberne sovinyon;kaberne savinyon;kaberne;kabernet;kabarne;каберне|cabernet-sauvignon;ru:Каберне-совиньон
merlot|Мерло|к|4|3|4|слива, вишня, малина, шоколад|Бордо, Франция|steak bird pasta cheese|Назвали, говорят, в честь чёрного дрозда: тот объедал спелые ягоды. Помягче Каберне, поэтому их вечно женят.|merlot;merlo;marlot|merlot;en:Merlot
saperavi|Саперави|к|5|5|4|чёрные ягоды, чернослив, лакрица, шоколад|Кахетия, Грузия|lamb steak cheese|По-грузински «придающий цвет»: у него даже мякоть красная. Белую рубашку пожалей.|saperavi;saparavi;sapervi;speravi;saperav;saperavy|https://www.winetourism.com/saperavi/;ru:Саперави
madrasa|Мадраса|к|||2|вишня, ежевика, кислая вишня|село Мадраса, Шемаха|lamb dolma cheese bird|Наша, из села Мадраса под Шемахой. «Qız Qalası» и «Yeddi Gözəl» делают из неё же.|madrasa;medrese;medresa;madrese;matrasa;matrassa;madrasah;матраса|ru:Матраса (виноград);en:Madrasa (grape)
syrah|Сира (Шираз)|к|5|3|4|черника, слива, чёрный перец, шоколад|долина Роны, Франция|lamb steak dolma|В Австралии его зовут Шираз. Виноград один, паспорта два.|syrah;shiraz;siraz;sira;syraz;sirah;schiraz;surah;шираз;сира|syrah;en:Syrah
pinotnoir|Пино Нуар|к|3|4|1|малина, вишня, клубника, грибы|Бургундия, Франция|bird fish cheese|Тонкокожий и капризный. Зато из красных он один из немногих дружит с рыбой.|pinot noir;pinot nero;pino nuar;pino noir;pinot nuar;spatburgunder|pinot-noir;en:Pinot noir
montepulciano|Монтепульчано|к|4|4|4|слива, ежевика, тимьян|Абруццо, Италия|pasta cheese|Есть сорт Монтепульчано и есть город Монтепульчано. Вино из города делают из другого сорта. Италия, не спрашивай.|montepulciano|montepulciano;en:Montepulciano (grape)
primitivo|Примитиво (Зинфандель)|к|4|2|4|ежевика, клубника, корица, табак|Хорватия|lamb dolma pasta bird|Имя не про ум: primitivo значит «раннеспелый». В Америке живёт под фамилией Зинфандель.|primitivo;zinfandel;primetivo|zinfandel;en:Zinfandel
nerodavola|Неро д’Авола|к|4|3|4|чёрная вишня, слива, лакрица, перец|Сицилия|steak pasta|Назван в честь городка Авола на юге Сицилии. Тушёная говядина при виде него сама лезет в кастрюлю.|nero davola;nero d avola;nero avola;nerodavola;nero davolo;nero d avolo|nero-davola;en:Nero d'Avola
sangiovese|Санджовезе|к|4|4|4|кислая вишня, томат, чайный лист|Тоскана, Италия|pasta lamb|Имя переводят как «кровь Юпитера». На нём держится всё Кьянти.|sangiovese;sangiovesse;sanciovese|sangiovese;en:Sangiovese
grenache|Гренаш (Гарнача)|к|4|3|3|малина, клубника, белый перец|Испания|lamb steak|В Испании он Гарнача, на Сардинии Каннонау. На язык мягкий, по градусам хитрый.|grenache;garnacha;garnatxa;cannonau;grenache noir;garnacha tinta|grenache;en:Grenache
malbec|Мальбек|к|5|2|3|слива, ежевика, какао|Франция|lamb steak cheese|Родом из Франции, карьеру сделал в Аргентине. Плотный, но не злой.|malbec;malbek|malbec;en:Malbec
pinotage|Пинотаж|к|5|4|4|чёрная вишня, ежевика, инжир, дымок|ЮАР|lamb steak pasta|В 1925 году в ЮАР скрестили Пино Нуар с Сенсо. Вышел прирождённый шашлычник.|pinotage;pinotaj|pinotage;en:Pinotage
aleatico|Алеатико|к||||роза, личи, лесные ягоды|Италия|solo sweet cheese|Пахнет розами, как подъезд Светы восьмого марта.|aleatico;aleateco;aliateko;aliateco;aliatiko;aliatico;alyatiko;aleatiko|en:Aleatico
alicante|Аликанте Буше|к|5|3|4|ежевика, чёрная вишня, слива, табак|Франция|lamb steak|Редкий случай: красная у ягоды и кожица, и мякоть. В деле с 1866 года.|alicante bouschet;alicante buse;alikante bouschet;alicante boushet;alikante buse;alikante;alicante|alicante-bouschet;en:Alicante Bouschet
tempranillo|Темпранильо|к|4|4|4|вишня, слива, инжир, табак|Испания|lamb steak pasta|Имя от испанского temprano, «рано»: созревает на несколько недель раньше соседей. Я так на работу не прихожу.|tempranillo;tempranilo|tempranillo;en:Tempranillo
petitverdot|Пти Вердо|к|5|3|5|чёрная вишня, слива, фиалка|Бордо, Франция|steak cheese|«Маленький зелёный»: бывает, что просто не успевает созреть. Когда успевает, выходит густо и серьёзно.|petit verdot;petit verdo;petite verdot;pti verdo;verdot|petit-verdot;en:Petit Verdot
carmenere|Карменер|к|3|4|3|малина, слива, болгарский перец, паприка|Бордо, Франция|steak|Его считали вымершим, а он почти весь двадцатый век жил в Чили под именем Мерло. Вот это я понимаю, сменил паспорт.|carmenere;karmener|carmenere;en:Carménère
negroamaro|Негроамаро|к|4|3|4|чёрная вишня, слива, чернослив|Апулия, Италия|dolma bird pasta|«Чёрный и горький». Звучит как мой дневник после развода.|negroamaro;negro amaro;negramaro|negroamaro;en:Negroamaro
nebbiolo|Неббиоло|к|4|4|5|вишня, роза, дёготь, анис|Пьемонт, Италия|cheese pasta|Имя, скорее всего, от nebbia, «туман». Из него делают Бароло. На вид бледный, а вяжет как надо.|nebbiolo;nebiolo|nebbiolo;en:Nebbiolo
barbera|Барбера|к|4|5|1|кислая вишня, ежевика, лакрица|Пьемонт, Италия|pasta lamb|Кислинки полно, терпкости почти нет. Удобный в быту. Не то что некоторые.|barbera d asti;barbera dasti;barbera d alba;barbera dalba;barbera|barbera;en:Barbera
corvina|Корвина|к|3|4|1|кислая вишня, корица, миндаль|Венето, Италия|pasta bird cheese|Из неё делают Вальполичеллу. А если ягоды сначала подвялить, выйдет Амароне.|corvina;corvina veronese;corvinone|corvina;en:Corvina
aglianico|Альянико|к|5|4|5|чёрная вишня, слива, дым, белый перец|юг Италии|lamb steak|Вяжет так, что молчишь. Дай ему час подышать, и подружитесь.|aglianico|aglianico;en:Aglianico
refosco|Рефоско|к|4|4|3|вишня, травы, анис, дым|Фриули, Италия|salad steak|Дома его пьют с ветчиной и густым фасолевым супом. Простой мужик.|refosco;refesco;refosko;refosco dal peduncolo rosso|refosco;en:Refosco
cabfranc|Каберне Фран|к|3|5|4|клубника, малина, болгарский перец, фиалка|Франция|bird dolma pasta cheese|Отец Каберне Совиньона. Сын прославился, отец не в обиде.|cabernet franc;cab franc;kaberne fran|cabernet-franc;en:Cabernet Franc
khindogni|Хиндогны|к|||4||Карабах|lamb steak|Старый карабахский сорт, тёмный и с характером. В 2025-м из винограда села Туг вышло первое вино.|khindogni;xindogni;xindoqni;hindogni;xindognu;khindoghni;xindogny;hindogny|https://xalqqazeti.az/en/iqtisadiyyat/150157-first-wine-produced-from-khindogni
dolcetto|Дольчетто|к|4|2|1|слива, ежевика, какао|Пьемонт, Италия|dolma pasta steak|«Сладенький», а вино обычно сухое. Маркетинг.|dolcetto;dolcetto d alba;dolcetto dalba|dolcetto;en:Dolcetto
okuzgozu|Окюзгёзю|к|3|4|3|ежевика, шелковица, кислая вишня|Турция||«Бычий глаз»: ягоды крупные и круглые. Кислинки много, терпкости в меру.|okuzgozu;okuz gozu|en:Öküzgözü
bogazkere|Богазкере|к|5||5|сухофрукты, инжир, специи|Турция|steak lamb|Переводится примерно как «дерущий горло». Честно предупредили.|bogazkere|en:Boğazkere
kalecik|Каледжик Карасы|к|2|||красные ягоды|Турция||Чуть не пропал, в семидесятых его спас учёный из Анкары. Вино лёгкое и ягодное.|kalecik karasi;kalecik|en:Kalecik Karası
carignan|Кариньян|к|3|4|3|клюква, малина, табак|Испания|lamb steak|В 1988-м был самым посаженным сортом Франции. Слава прошла, виноград остался.|carignan;carinena;mazuelo;carignano|carignan;en:Carignan
mourvedre|Мурведр (Монастрель)|к|5|3|5|ежевика, чёрный перец, какао, табак|Испания|lamb steak|Пахнет дичью, дымом и перцем. К копчёному и шашлыку.|mourvedre;monastrell;mataro|monastrell-mourvedre;en:Mourvèdre
frappato|Фраппато|к|2|3|1|клубника, гранат, белый перец|Сицилия|bird dolma|Красное для тех, кто боится красного: лёгкое и почти не вяжет.|frappato|frappato;en:Frappato
nerello|Нерелло Маскалезе|к|2|4|3|вишня, апельсиновая цедра, тимьян|Сицилия|bird|Растёт на склонах Этны. После соседа с дрелью вулкан уже не пугает.|nerello mascalese;nerello|nerello-mascalese;en:Nerello Mascalese
cinsault|Сенсо|к|2|3|1|малина, кислая вишня, фиалка|юг Франции|steak|Лёгкий и ягодный. Отец южноафриканского Пинотажа.|cinsault;cinsaut|cinsault;en:Cinsaut
marselan|Марселан|к|||2||Франция||В 1961 году у городка Марсейян скрестили Каберне Совиньон с Гренашем. Молодой, а уже прижился в Шемахе.|marselan|en:Marselan
bobal|Бобаль|к|3|4|3|ежевика, гранат, лакрица|Испания|bird|Любит курицу под гранатовым соусом. То есть почти наш.|bobal|bobal;en:Bobal
xinomavro|Ксиномавро|к|4|5|5|малина, слива, анис, табак|Греция|steak pasta bird|Его сравнивают с Бароло. Кислинка, терпкость и характер, всё на максимум.|xinomavro|xinomavro;en:Xinomavro
gamay|Гаме|к|2|4|0|гранат, ежевика, фиалка|Франция|bird fish pasta steak solo|Из него Божоле. Ладит почти с любой едой, совсем бесконфликтный.|gamay|gamay;en:Gamay
lambrusco|Ламбруско|к|2|4|3|клубника, ежевика, гибискус|Италия|pasta salad|Красное, которое шипит. В Италии так можно.|lambrusco;lambrusko|https://winefolly.com/wines/lambrusco/;en:Lambrusco
touriga|Турига Насьонал|к|5||5|чёрные ягоды|Португалия|steak|Ягоды мелкие, урожай скромный, а в портвейне он главный.|touriga nacional;touriga|en:Touriga Nacional
shirvanshahi|Ширваншахи|к|||||Ширван|sweet|Местный красный. Сахара набирает много, поэтому любит десертные вина.|shirvanshahi;sirvansahi;shirvansahi;sirvanshahi|https://www.jancisrobinson.com/articles/wwc22-nicola-kelly
hamburg|Мускат гамбургский|к|||||||Тёмный мускат: его и едят, и в десертное вино пускают.|muscat hamburg;hamburg muscat;black muscat;yelenendorf muscat|en:Black Muscat
aleksandrouli|Александроули|к||||малина, гранат|Рача, Грузия||Главный в Хванчкаре.|aleksandrouli;alexandrouli;aleqsandrouli|en:Aleksandrouli
zweigelt|Цвайгельт|к|||||Австрия||Австриец. Подробностей о нём у меня пока нет, врать не буду.|zweigelt;blauer zweigelt|
petitesirah|Пти Сира|к|||||||Родня Сира, но не он сам. Подробностей у меня нет, врать не буду.|petite sirah;petite syrah|
chardonnay|Шардоне|б|3|3|0|яблоко, лимон, ананас, после бочки ваниль и масло|Бургундия, Франция|bird fish salad cheese|Хамелеон: без бочки пахнет яблоком, из бочки маслом и ванилью. Что попадётся, решает винодел.|chardonnay;chardonay;sardone;shardonne;sardonne;chardone;cardonnay;shardone;sardonay|chardonnay;en:Chardonnay
pinotgris|Пино Гриджо|б|2|4|0|персик, лимонная цедра, дыня|Франция|salad fish dolma|По-итальянски Гриджо, по-французски Гри. В Италии лёгкое, в Эльзасе солиднее. Как люди на отдыхе.|pinot grigio;pinot gris;pinot grigo;pino gricio;pino grigio;pinot griggio;pino gri;grauburgunder|pinot-gris;en:Pinot gris
sauvblanc|Совиньон Блан|б|2|5|0|крыжовник, скошенная трава, грейпфрут, маракуйя|Франция|green cheese fish bird|Пахнет скошенной травой и крапивой. К кутабам с зеленью в самый раз.|sauvignon blanc;sauvignon blan;sauv blanc;sovinyon blanc;sovinyon blan;sauvignon;savignon blanc;sauvingnon blanc;sovinyon;savinyon;sauv block|sauvignon-blanc;en:Sauvignon blanc
moscato|Мускат|б|1|4|0|виноград, цветок апельсина, персик, роза||sweet spicy salad|Редкий случай, когда вино пахнет именно виноградом.|moscato;muscat;muskat;moscat;moscato bianco;moscato giallo;moscatel;muskatel|muscat-blanc;en:Muscat (grape)
rkatsiteli|Ркацители|б|2|4|0|ананас, лайм, эстрагон|Кахетия, Грузия|plov fish lamb|«Красный стебель». В Союзе его сажали больше всех, и у нас он до сих пор на каждой полке.|rkatsiteli;rkasiteli;rkaciteli;rkasateli;rkatsitelli;rkatsitele;rkasitelli;rkasteli;erkasiteli;rkatsitel;rkatziteli;rkats|rkatsiteli;ru:Ркацители
bayanshira|Баян Шира|б|2||0|цитрус, персик, травы, белые цветы|село Баян, Дашкесан|fish bird salad green|Наш белый, из села Баян. Из местных лучший для игристого, и это не я, это Википедия.|bayan shira;bayanshira;bayansire;bayansira;bayan sire;bayan sira;bayan shirey;bayanshirey;bayanshiri;bayansiri;b sire;bsirke;bayan shire;баян ширей;баяншира|ru:Баяншира;en:Bayan Shirey
riesling|Рислинг|б|1|5|0|лайм, зелёное яблоко, жасмин, мёд|Германия|spicy fish bird plov|С годами начинает пахнуть бензином, и для рислинга это комплимент.|riesling;risling;rislinq;reisling;rieslinq|riesling;en:Riesling
gewurz|Гевюрцтраминер|б|3|1|0|личи, роза, грейпфрут, имбирь|Южный Тироль|spicy plov cheese|Имя с первого раза не выговоришь, запах с первого раза не забудешь: роза и личи.|gewurztraminer;gewurztraminner;gevurztraminer;traminer;traminer aromatico;tranimer;traminer aromatic|gewurztraminer;en:Gewürztraminer
viognier|Вионье|б|5|2|0|мандарин, персик, манго, жимолость|долина Роны, Франция|bird spicy plov|В 1965 году во всей долине Роны его оставалось три гектара. Теперь растёт даже в Габале.|viognier;viogner;vionye;viogniere;vioniere|viognier;en:Viognier
verdejo|Вердехо|б|1|4|0|лайм, дыня, фенхель|Руэда, Испания|fish bird green|Чуть не исчез в середине прошлого века, спас его один упрямый винодел.|verdejo;verdexo;verdeho|verdejo;en:Verdejo
vermentino|Верментино|б|2|4|0|лайм, грейпфрут, зелёное яблоко, миндаль|Италия|fish bird green|У него три паспорта: в Лигурии он Пигато, в Пьемонте Фаворита.|vermentino;pigato;favorita|vermentino;en:Vermentino
trebbiano|Треббиано|б|2|4|0|белый персик, лимон, зелёное яблоко|Италия|cheese pasta bird fish|Во Франции он Уньи Блан, и из него гонят коньяк. Двойная жизнь.|trebbiano;ugni blanc;trebiano|trebbiano-toscano;en:Trebbiano
pecorino|Пекорино|б|||0||Марке, Италия|cheese|Это не сыр. Хотя слово то же самое.|pecorino|en:Pecorino (grape)
ribolla|Риболла Джалла|б|2|4|0|печёное яблоко, мандарин, тимьян|Фриули, Италия|fish salad|Лёгкая, с кислинкой. Жареным креветкам то что надо.|ribolla gialla;ribolla|ribolla-gialla;en:Ribolla Gialla
malvasia|Мальвазия|б|||0||||По слухам, в 1478 году в бочке мальвазии утопили герцога. Столько вина зря.|malvasia;malvazia;malvasia istriana|en:Malvasia
grillo|Грилло|б|2|4|0|грейпфрут, цветок апельсина, тимьян|Сицилия|fish pasta green|На нём стоит марсала, но и сам по себе хорош.|grillo|grillo;en:Grillo
aligote|Алиготе|б|1|5|0|яблоко, персик, белые цветы|Бургундия, Франция|fish salad cheese|Лёгкий и кислый. Добавь чёрносмородиновый ликёр, и это уже коктейль кир.|aligote;aliqote|aligote;en:Aligoté
chenin|Шенен Блан|б|2|5|0|айва, яблоко, груша, мёд|долина Луары, Франция|spicy salad|Айва, мёд и кислинка. Кисло-сладкие блюда при нём ведут себя прилично.|chenin blanc;chenin;senin blan|chenin-blanc;en:Chenin blanc
semillon|Семильон|б|3|3|0|лимон, воск, персик, ромашка|Бордо, Франция|fish cheese|Любит благородную плесень: из такого винограда получается Сотерн.|semillon;semilion|semillon;en:Sémillon
albarino|Альбариньо|б|1|5|0|лимонная цедра, грейпфрут, нектарин|Испания и Португалия|fish green|Всё, что когда-то плавало, его лучшие друзья.|albarino;alvarinho|albarino;en:Albariño
viura|Виура (Макабео)|б|2|3|0|дыня, лайм, фундук|Испания|spicy bird|Белая Риоха стоит на нём, и без него не обходится кава.|viura;macabeo|viura;en:Macabeo
furmint|Фурминт|б|1|5|0|лимон, зелёное яблоко, имбирь, дым|Венгрия|bird fish|Главный в Токае. Умеет и сухим, и сладким до неприличия.|furmint|furmint;en:Furmint
pinotblanc|Пино Блан|б|1|3|0|груша, персик, миндаль|Франция|salad cheese fish|Тихий и скромный. Сливочные заправки любит, так что к оливье зови смело.|pinot blanc;pinot bianco;pino blan;weissburgunder|pinot-blanc;en:Pinot blanc
cortese|Кортезе|б|1|4|0|лимон, яблоко, миндаль|Пьемонт, Италия|fish pasta|Из него Гави. В Генуе его берут к рыбе и к пасте с песто.|cortese|cortese;en:Cortese
garganega|Гарганега|б|2|4|0|персик, дыня, мандарин|Венето, Италия|bird fish green|Из неё Соаве.|garganega;gargenega|garganega;en:Garganega
glera|Глера|б|1|4|0|зелёное яблоко, груша, дыня|Италия|salad spicy solo fish|До 2009 года сорт так и звали: просекко. Потом имя отдали вину.|glera|https://winefolly.com/wines/prosecco/;en:Glera (grape)
friulano|Фриулано|б|1|5|0|грейпфрут, груша, эстрагон|Фриули, Италия|green salad|Раньше звался Токай Фриулано, но у венгров свой Токай, и путаница им не нравилась.|friulano;tocai friulano|friulano;en:Sauvignon vert
falanghina|Фалангина|б|2|3|0|лимон, цветок апельсина, персик|Кампания, Италия|fish|Креветки, чеснок, лимон, петрушка. Ужин собран.|falanghina;falangina|falanghina;en:Falanghina
fiano|Фиано|б|2|3|0|дыня, груша, фундук|Кампания, Италия|bird fish|Курица с апельсином и розмарином, вот его слабость.|fiano|fiano;en:Fiano (grape)
inzolia|Инзолия|б|||0|орех|Сицилия||Узнать легко: пахнет орехом.|inzolia;insolia;ansonica;inzolla|en:Inzolia
carricante|Карриканте|б||5|0||Сицилия|fish|Имя от caricare, «грузить»: урожай такой, что телеги не хватает.|carricante|en:Carricante
catarratto|Катарратто|б|2|3|0|лимон, яблоко, персик|Сицилия|pasta fish salad|Овощи, рыба, паста с ракушками. Сицилийский обед в бокале.|catarratto;catarrato|catarratto;en:Catarratto
zibibbo|Зибиббо|б|3|3|0|мандарин, мёд, личи|Сицилия|sweet cheese|Он же Мускат Александрийский. Пахнет виноградом, и никого не обманывает.|zibibbo;muscat of alexandria;muscat d alexandrie|muscat-of-alexandria;en:Muscat of Alexandria
torrontes|Торронтес|б|2|3|0|лимон, персик, роза|Аргентина|spicy plov|Аргентинец с запахом роз. Любит всё пряное.|torrontes;torontes|torrontes;en:Torrontés
sultaniye|Султание|б|2|||​|Турция||Это кишмиш. Да, тот самый. В Турции из него делают лёгкое белое.|sultaniye;sultana|en:Sultana (grape)
kisi|Киси|б||||​|Кахетия, Грузия||В Кахетии им заменяют Ркацители те, кому не хватает аромата.|kisi|ru:Киси
mtsvane|Мцване|б|||0||Кахетия, Грузия|fish salad|По-грузински «зелёный», а ещё «молодой». Добавляет аромата Ркацители.|mtsvane;msvane;mcvane;mtsvani;mchvane|en:Mtsvane
tsolikouri|Цоликоури|б|||0|цветы, мёд|запад Грузии||Из него полусладкое Твиши.|tsolikouri;tsolikauri;solikauri;tsolikuri|ru:Цоликаури
gruner|Грюнер Вельтлинер|б|2|5|0|крыжовник, белый перец|Австрия|bird fish|Венский шницель без него считает себя просто котлетой.|gruner veltliner;gruner|gruner-veltliner;en:Grüner Veltliner
marsanne|Марсан|б|3|2|0|айва, мандарин, абрикос|долина Роны, Франция|fish spicy|Плотный и фруктовый, креветки рядом с ним довольны.|marsanne|marsanne;en:Marsanne
roussanne|Руссан|б|3|3|0|лимон, абрикос, ромашка|долина Роны, Франция|fish|Пахнет травяным чаем. Краб и паштет не против.|roussanne|roussanne;en:Roussanne
grenacheblanc|Гренаш Блан|б|3|2|0|груша, лимонная цедра, жимолость|Испания|fish|Крепкий и мягкий сразу. К тунцу и меч-рыбе.|grenache blanc;garnacha blanca|grenache-blanc;en:Grenache blanc
clairette|Клерет|б|||||юг Франции||Обычно играет в команде, соло поёт редко.|clairette|en:Clairette blanche
colombard|Коломбар|б|||0|гуава|Франция||Пахнет гуавой. Я гуаву в глаза не видел, но верю.|colombard;colombar|en:Colombard
silvaner|Сильванер|б||4|0||Германия||Спокойный, почти без запаха. Иногда это плюс.|silvaner;sylvaner|en:Silvaner
picpoul|Пикпуль|б|||0||юг Франции||Подробностей о нём у меня нет, врать не буду.|picpoul de pinet;picpoul|
assyrtiko|Ассиртико|б|||0||Греция||Греческий белый. Подробностей у меня пока нет, врать не буду.|assyrtiko|
`)) GRAPE[k] = { k, n, c, b: NUM(b), a: NUM(a), t: NUM(t), ar: ar.replace(/\u200b/g, ""), home, tags: tags ? tags.split(" ") : [], say, sp: sp.split(";"), src: (src || "").split(";").filter(Boolean) };

// ---------- МЕСТА ----------
// ключ|имя|страна|цвет|сладость 0–3|сорта|плотность|кислинка|терпкость|запахи|к чему|что скажет Игорь|как пишут|источники|особое (fz игристое, ft креплёное)
// ключ с «_w» — то же место, если вино белое
for (const [k, n, cty, c, sw, g, b, a, t, ar, tags, say, sp, src, fl] of LINE(`
kindz|Киндзмараули|Грузия|к|2|saperavi||||чёрные ягоды|cheese choco|Сахар тут свой, из ягоды, 30–50 граммов на литр. Никто ничего не подсыпал.|kindzmarauli;kinzmarauli;kindzmarau;kindzmaraul;kindzmaruli;kinzmaraul;kindzimarauli;kindzmarauly|en:Kindzmarauli
khvan|Хванчкара|Грузия|к|2|aleksandrouli||||малина, гранат|cheese choco|Горная Рача, два сорта с труднопроизносимыми именами. Медаль в Бельгии взяли ещё в 1907-м.|khvanchkara;xvanckara;xvancqara;hvanchkara;kvanchkara;khvanchkhara;hvanckara|ru:Хванчкара (вино)
akha|Ахашени|Грузия|к|2|saperavi||||шоколад, гранат|choco cheese|Саперави с шоколадной ноткой, полусладкое от природы. Делают с 1958 года.|akhasheni;axaseni;ahasheni;axasheni;akasheni|en:Akhasheni
mukuz|Мукузани|Грузия|к|0|saperavi||||дуб, чёрные ягоды|steak lamb cheese|Саперави, которое пожило в дубовой бочке. По традиции года три.|mukuzani;mukuzan|en:Mukuzani;ru:Мукузани (вино)
naper|Напареули|Грузия|к|0|saperavi||||||Телави, Кахетия. Красное тут делают с 1890 года.|napareuli|ru:Напареули (вино)
naper_w|Напареули|Грузия|б|0|rkatsiteli mtsvane||||||Телави, Кахетия. Белое тут делают с 1893 года.||ru:Напареули (вино)
tsin|Цинандали|Грузия|б|0|rkatsiteli*85 mtsvane*15|||||fish bird|Имение князя Чавчавадзе. Продают с 1886 года, в СССР считалось вином номер один.|tsinandali;cinandali;sinandali;tsinandaly;chinandali|ru:Цинандали (вино)
alaz|Алазанская долина|Грузия|к|2|saperavi*60 rkatsiteli*40||||||В долине теплее, чем у соседей, вот виноград и слаще.|alazani valley;alazan valley;alazani;alazan;alazanskaya;alazany;alaznis;alazanis|en:Georgian wine
alaz_w|Алазанская долина|Грузия|б|2|rkatsiteli||||||В долине теплее, чем у соседей, вот виноград и слаще.||en:Georgian wine
piros|Пиросмани|Грузия|к||saperavi||||||Брожение останавливают холодом, поэтому сахар остаётся свой, виноградный.|pirosmani;pirosman|ru:Пиросмани (вино)
piros_w|Пиросмани|Грузия|б||tsolikouri||||||Белое Пиросмани делают из Цоликоури и Цицки.||en:Georgian wine
sachino|Сачино|Грузия||1|||||||Полусухое, выпускают с 1984 года.|sachino;sacino|en:Georgian wine
tvishi|Твиши|Грузия|б|2|tsolikouri||||цветы, мёд||Полусладкое, раскрывается не сразу. Дай ему минут десять.|tvishi;tvisi|ru:Твиши (вино)
chianticl|Кьянти Классико|Италия|к|0|sangiovese|4|4|5|вишня, слива, кожа|pasta|Самое старое сердце Кьянти. Чёрный петух на горлышке бывает только у него.|chianti classico;chianti clasico;chianti classiko|https://winefolly.com/wines/chianti/;en:Chianti
chianti|Кьянти|Италия|к|0|sangiovese|4|4|5|вишня, слива, томатный лист|pasta|Минимум 80% Санджовезе. Кислинка к кислинке: томатный соус рядом с ним оживает.|chianti;kianti;chianty|https://winefolly.com/wines/chianti/;en:Chianti
brunello|Брунелло ди Монтальчино|Италия|к|0|sangiovese|4|4|5|вишня, слива, кожа|steak salad|Чистый Санджовезе, дорогой и терпеливый. С ветчиной и вяленым мясом ведёт себя идеально.|brunello di montalcino;brunello;brunello montalcino|https://winefolly.com/wines/brunello-di-montalcino/;en:Brunello di Montalcino
rossomont|Россо ди Монтальчино|Италия|к|0|sangiovese|||||pasta|Тот же Санджовезе, что в Брунелло, только ждать меньше и платить меньше.|rosso di montalcino|en:Rosso di Montalcino
nobile|Вино Нобиле|Италия|к|0|sangiovese|||||pasta|Из города Монтепульчано, но из Санджовезе. Сорт Монтепульчано тут ни при чём.|vino nobile di montepulciano;vino nobile;nobile di montepulciano;rosso di montepulciano|en:Vino Nobile di Montepulciano
morellino|Мореллино|Италия|к|0|sangiovese|||||pasta|Мореллино это домашнее имя Санджовезе. Его тут не меньше 85%.|morellino di scansano;morellino|en:Morellino di Scansano
barolo|Бароло|Италия|к|0|nebbiolo|5|5|5|малина, вишня, роза, дёготь|steak cheese pasta|Держат не меньше трёх лет. Откроешь рано, свяжет рот и обидится.|barolo|https://winefolly.com/wines/barolo/;en:Barolo
barbaresco|Барбареско|Италия|к|0|nebbiolo|||||cheese pasta|Тоже Неббиоло, но покладистее Бароло.|barbaresco|en:Barbaresco
gavi|Гави|Италия|б|0|cortese|||||fish pasta|Кортезе из Пьемонта. До Генуи рукой подать, отсюда и дружба с рыбой.|gavi di gavi;gavi|cortese;en:Cortese
mdasti|Москато д’Асти|Италия|б|3|moscato|1|4|0||sweet|Сладкое, чуть шипит, градусов кот наплакал. С миндальным пирогом уходит первым.|moscato d asti;moscato dasti;moscato di asti|en:Moscato d'Asti
asti|Асти|Италия|б|3|moscato|1|4|0||sweet|Сладкое игристое из Муската. Света считала его шампанским, я не спорил.|asti spumante;asti;asti dolce|en:Asti wine|fz
valpo|Вальполичелла|Италия|к|0|corvina|3|5|1|кислая вишня, корица, миндаль|bird pasta|Лёгкая, с кислинкой. Курица, пицца, без понтов.|valpolicella classico;valpolicella;valpolecella;valpol;valpolichella|https://winefolly.com/wines/valpolicella/;en:Valpolicella
ripasso|Рипассо|Италия|к|0|corvina|||||steak cheese|Вальполичелла, которую подержали на выжимках от Амароне. Набралась ума у старшего.|valpolicella ripasso;ripasso valpolicella;ripasso;valpolicella classico superiore ripasso;valpolicella superiore ripasso;ripasso della valpolicella|en:Ripasso
amarone|Амароне|Италия|к|0|corvina|5||||steak cheese lamb|«Большой горький»: виноград сначала подвяливают. Крепкое и густое, не торопись.|amarone della valpolicella classico;amarone della valpolicella;amarone valpolicella;amarone|en:Amarone
recioto|Речото|Италия|к|3|corvina|||||sweet choco|Сладкий брат Амароне из того же подвяленного винограда.|recioto della valpolicella;recioto|en:Recioto
bardolino|Бардолино|Италия|к|0|corvina|||||bird pasta|Та же Корвина с озера Гарда, только налегке.|bardolino classico;bardolino;chiaretto;bardolino chiaretto|en:Bardolino DOC
soave|Соаве|Италия|б|0|garganega|||||bird fish green|Не меньше 70% Гарганеги, пахнет лимоном и миндалём.|soave classico;soave;soave superiore|garganega;en:Soave (wine)
prosecco|Просекко|Италия|б||glera|1|4|0|зелёное яблоко, груша, дыня|salad spicy solo fish|Не меньше 85% Глеры. Имя от деревни под Триестом, а поёт на весь мир.|prosecco superiore;cartizze;prosecco;prosseco;proseco;prosekko;valdobbiadene;conegliano|https://winefolly.com/wines/prosecco/;en:Prosecco|fz
franciacorta|Франчакорта|Италия|б|0|chardonnay pinotnoir|1|5|0|лимон, персик, миндаль|cheese salad|Делают в бутылке, как шампанское. Просто кричат об этом меньше.|franciacorta|https://winefolly.com/wines/franciacorta/;en:Franciacorta DOCG|fz
mabruzzo|Монтепульчано д’Абруццо|Италия|к|0|montepulciano|||||pasta cheese|Сорт Монтепульчано из Абруццо. С мясной пиццей работает без сбоев.|montepulciano d abruzzo;montepulciano dabruzzo;montepulciano abruzzo;montepulciano di abruzzo|montepulciano;en:Montepulciano d'Abruzzo
tabruzzo|Треббиано д’Абруццо|Италия|б|0|trebbiano|||||cheese pasta bird|Простое белое из Абруццо. К белой пицце и жареной курице.|trebbiano d abruzzo;trebbiano dabruzzo;trebbiano abruzzo|trebbiano-toscano;en:Trebbiano d'Abruzzo
cerab|Черазуоло д’Абруццо|Италия|р|0|montepulciano|||||pasta|Розовое, но тёмное: кожица у Монтепульчано красит моментально.|cerasuolo d abruzzo;cerasuolo dabruzzo|en:Cerasuolo d'Abruzzo
etna|Этна|Италия|к|0|nerello|||||bird|Виноград с вулкана. В бокале не дымится, я проверял.|etna rosso;etna;sul vulcano|nerello-mascalese;en:Etna DOC
etna_w|Этна|Италия|б|0|carricante|||||fish|Виноград с вулкана. В бокале не дымится, я проверял.|etna bianco|en:Etna DOC
manduria|Примитиво ди Мандурия|Италия|к||primitivo|||||lamb dolma pasta|Самое известное Примитиво, с каблука итальянского сапога.|primitivo di manduria;manduria|zinfandel;en:Primitivo di Manduria
salice|Саличе Салентино|Италия|к|0|negroamaro|||||dolma bird pasta|Городок Саличе в Апулии, внутри Негроамаро.|salice salentino|negroamaro;en:Salice Salentino DOC
taurasi|Таурази|Италия|к|0|aglianico|||||lamb steak|Альянико, которому дали повзрослеть.|taurasi|aglianico;en:Taurasi DOCG
marsala|Марсала|Италия||3|grillo|5|3|0|абрикос, ваниль, табак|cheese sweet|Половину мира ею приучили тушить курицу с грибами. А её ещё и пьют.|marsala|https://winefolly.com/wines/marsala/;en:Marsala wine|ft
passito|Пассито|Италия||3|||||изюм, мёд|sweet cheese|Виноград подвялили, вода ушла, сахар остался.|passito di pantelleria;passito|en:Straw wine
bordeaux|Бордо|Франция|к|0|cab merlot|5|3|5|чёрная смородина, вишня, графит|steak lamb|Каберне и Мерло в одном браке, и ничего, живут. Мы со Светой не смогли.|bordeaux superieur;bordeaux rouge;bordeaux;bordo;bordeaux superior|https://winefolly.com/wines/bordeaux-blend-red/;en:Bordeaux wine
bordeaux_w|Бордо|Франция|б|0|sauvblanc semillon|2|4|0|грейпфрут, крыжовник, лимон|fish bird|Белое Бордо: Совиньон Блан с Семильоном. К форели и суши.|bordeaux blanc;entre deux mers|https://winefolly.com/wines/bordeaux-blend-white/;en:Bordeaux wine
medoc|Медок|Франция|к|0|cab merlot|5|3|5|чёрная смородина, вишня, графит|steak lamb|Левый берег Бордо, тут главный Каберне. Молодым любит вязать.|haut medoc;medoc|https://winefolly.com/wines/bordeaux-blend-red/;en:Médoc AOC
margaux|Марго|Франция|к|0|cab merlot|5|3|5|чёрная смородина|steak lamb|Деревня в Медоке, а звучит как имя бывшей. Не моей.|margaux|https://winefolly.com/wines/bordeaux-blend-red/;en:Margaux AOC
pauillac|Пойяк|Франция|к|0|cab merlot|5|3|5|чёрная смородина|steak lamb|Медок, где живут самые дорогие замки. На ценник смотри сидя.|pauillac|https://winefolly.com/wines/bordeaux-blend-red/;en:Pauillac AOC
stjulien|Сен-Жюльен|Франция|к|0|cab merlot|5|3|5|чёрная смородина|steak lamb|Маленькая деревня в Медоке с большими ценами.|saint julien;st julien|https://winefolly.com/wines/bordeaux-blend-red/;en:Saint-Julien AOC
stestephe|Сент-Эстеф|Франция|к|0|cab merlot|5|3|5|чёрная смородина|steak lamb|Север Медока. Суровое, просит мяса и времени.|saint estephe;st estephe|https://winefolly.com/wines/bordeaux-blend-red/;en:Saint-Estèphe AOC
graves|Грав|Франция|к|0|cab merlot|5|3|5|чёрная смородина, вишня|steak lamb|Имя от гравия, на котором растёт лоза.|graves;pessac leognan;pessac|https://winefolly.com/wines/bordeaux-blend-red/;en:Graves (wine region)
stemilion|Сент-Эмильон|Франция|к|0|merlot cabfranc|||||steak bird|Правый берег Бордо, тут главный Мерло. Мягче соседей через реку.|saint emilion grand cru;st emilion grand cru;saint emilion;st emilion;emilion;saint emillion;montagne saint emilion|en:Saint-Émilion AOC
pomerol|Помероль|Франция|к|0|merlot cabfranc|||||steak bird|Почти один Мерло. Земли мало, желающих много, отсюда и цена.|lalande de pomerol;pomerol|en:Pomerol AOC
sauternes|Сотерн|Франция|б|3|semillon|5|4|0|лимонный крем, абрикос, айва, мёд|cheese sweet|Виноград специально ждёт благородную плесень. Звучит страшно, пьётся как мёд.|sauternes;barsac|https://winefolly.com/wines/sauternais/;en:Sauternes (wine)
chablis|Шабли|Франция|б|0|chardonnay|1|4|0|айва, лайм, белые цветы, мел|fish|Шардоне без косметики: лайм, мел, кислинка. Морепродукты за него дерутся.|petit chablis;chablis premier cru;chablis;chabli|https://winefolly.com/wines/chablis/;en:Chablis wine
bourgogne|Бургундия|Франция|к|0|pinotnoir|||||bird cheese|Красное тут из Пино Нуар, и за лучшие грядки люди продают квартиры.|bourgogne;burgundy;gevrey chambertin;chambertin;nuits saint georges;nuits st georges;pommard;volnay;beaune;cote de beaune;vosne romanee;chambolle musigny;corton;mercurey;santenay;bourgogne pinot noir;cote de nuits|pinot-noir;en:Burgundy wine
bourgogne_w|Бургундия|Франция|б|0|chardonnay|||||bird fish|Белое тут из Шардоне. Родина, можно сказать, на экскурсию приехал.|meursault;puligny montrachet;chassagne montrachet;montrachet;pouilly fuisse;macon villages;macon;saint veran;vire clesse;bourgogne blanc;bourgogne chardonnay|chardonnay;en:Burgundy wine
beaujolais|Божоле|Франция|к|0|gamay|2|4|2|гранат, ежевика, фиалка, банан|bird fish steak|Красное, которое не обижается даже на рыбу.|beaujolais villages;beaujolais;morgon;fleurie;brouilly|https://winefolly.com/wines/beaujolais/;en:Beaujolais
rhone|Кот-дю-Рон|Франция|к|0|grenache syrah|4|3|4|малина, ежевика, розмарин|lamb dolma|Гренаш с Сира, пахнет ягодами и сухими травами. Печёный перец и маслины одобряют.|cotes du rhone villages;cotes du rhone;cote du rhone;rhone|https://winefolly.com/wines/rhone-gsm-blend/;en:Côtes du Rhône AOC
chateauneuf|Шатонёф-дю-Пап|Франция|к|0|grenache syrah mourvedre|4|3|4|малина, ежевика, розмарин|lamb steak|«Новый замок папы». Папы римского, не моего.|chateauneuf du pape;chateauneuf|https://winefolly.com/wines/rhone-gsm-blend/;en:Châteauneuf-du-Pape AOC
gigondas|Жигондас|Франция|к|0|grenache syrah|4|3|4|малина, ежевика, розмарин|lamb steak|Сосед Шатонёфа, только без папы и подешевле.|gigondas;vacqueyras|https://winefolly.com/wines/rhone-gsm-blend/;en:Gigondas AOC
hermitage|Эрмитаж|Франция|к|0|syrah|||||lamb steak|Не музей. Холм на Роне, где растёт Сира.|crozes hermitage;hermitage;ermitage;cote rotie;saint joseph;cornas|syrah;en:Hermitage AOC
condrieu|Кондрие|Франция|б|0|viognier|||||bird|Родина Вионье, долина Роны.|condrieu|viognier;en:Viognier
sancerre|Сансер|Франция|б|0|sauvblanc|1|5|0|крыжовник, грейпфрут, кремень|cheese fish salad|Козий сыр и Сансер, классика. Наша брынза тоже не против.|sancerre|https://winefolly.com/wines/sancerre/;en:Sancerre AOC
fume|Пуйи-Фюме|Франция|б|0|sauvblanc|||||cheese fish|Совиньон Блан с дымком, как от кремня.|pouilly fume;fume blanc|sauvignon-blanc;en:Pouilly-Fumé
vouvray|Вувре|Франция|б||chenin|1|5|0|лимон, абрикос, груша, мёд|fish cheese|Шенен Блан с Луары, бывает и сухим, и сладким. Читай этикетку.|vouvray|https://winefolly.com/wines/vouvray/;en:Vouvray (wine)
muscadet|Мюскаде|Франция|б|0|||||||Луара, сорт Мелон. К дыне отношения не имеет.|muscadet sevre et maine;muscadet|en:Muscadet
anjou|Роза Анжу|Франция|р||||||||Луара, сорт Гролло. Самое простое розовое в округе, без претензий.|rose d anjou;rose danjou;d anjou;danjou;anjou|en:Rosé d'Anjou
provence|Прованс|Франция|р|0||1|3|0|клубника, дыня, лепестки розы|salad pasta fish|Бледное розовое для тёплого дня. В декабре тоже работает, я проверял.|cotes de provence;cote de provence;provence;coteaux d aix en provence|https://winefolly.com/wines/provence-rose/;en:Provence wine
cahors|Каор|Франция|к|0|malbec|||||steak lamb|Не путай с церковным кагором: это сухой Мальбек с юга Франции.||malbec;en:Cahors wine
champagne|Шампанское|Франция|б||pinotnoir chardonnay|1|5|0|цитрус, яблоко, тост, миндаль|salad fish|Настоящее, из Шампани. Любит солёное и жареное. Чипсы, кстати, тоже.|moet chandon;moet;veuve clicquot;veuve cliquot;mumm;dom perignon;don perignon;krug;ruinart;dom ruinart;bollinger;taittinger;laurent perrier;pommery;pommary;piper heidsieck;louis roederer;roederer;perrier jouet;lanson;nicolas feuillatte;canard duchene;jacquart;deutz;billecart salmon;pol roger;paul roger;armand de brignac;armand brignac;gosset;moet chan;moet chaon|https://winefolly.com/wines/champagne/;en:Champagne|fz
cremant|Креман|Франция|б|0||1|5|0|лимон, персик, миндаль|salad cheese fish|Делают как шампанское, стоит дешевле. Умные берут его.|cremant de bourgogne;cremant de loire;cremant d alsace;cremant dalsace;cremant de limoux;cremant de bordeaux;cremant|https://winefolly.com/wines/cremant/;en:Crémant|fz
rioja|Риоха|Испания|к|0|tempranillo|4|4|4|вишня, слива, ваниль, кожа|lamb steak bird|Риоха и баранина: это даже не совет, это закон природы.|rioja alavesa;rioja;familia valdelana!;valdelana!;agnvs!;agnus!;duquesa de la victoria!;duquesa!;antano!;marques de caceres!;marques de riscal!;bodegas lan!|https://winefolly.com/wines/rioja-red/;en:Rioja (wine)
rioja_w|Риоха|Испания|б|0|viura|||||bird spicy|Белая Риоха. Да, такая тоже бывает, и главная в ней Виура.||viura;en:Rioja (wine)
ribera|Рибера-дель-Дуэро|Испания|к|0|tempranillo|||||steak lamb|Темпранильо с высокогорья. Мясо просит само.|ribera del duero;ribera;protos!|tempranillo;en:Ribera del Duero (DO)
priorat|Приорат|Испания|к|0|grenache carignan|4|4|5|чёрная вишня, слива, лакрица|steak lamb|Крутые склоны, мало винограда, много характера. С острым не дружит.|priorat;priorato|https://winefolly.com/wines/priorat/;en:Priorat (DOQ)
riasbaixas|Риас-Байшас|Испания|б|0|albarino|||||fish green|Берег океана в Галисии. Рыбе отсюда недалеко.|rias baixas|albarino;en:Rías Baixas (DO)
rueda|Руэда|Испания|б|0|verdejo|||||fish bird green|Вердехо, свежее и травяное.|rueda|verdejo;en:Rueda (DO)
toro|Торо|Испания|к|0|tempranillo|||||steak lamb|Торо значит бык. Темпранильо тут соответствующий.||tempranillo;en:Toro (DO)
jumilla|Хумилья|Испания|к|0|mourvedre|||||lamb steak|Жара, известняк и Монастрель.|jumilla|monastrell-mourvedre;en:Jumilla (DO)
cava|Кава|Испания|б||viura|1|5|0|айва, лайм, яблоко, миндаль|salad fish|Метод как у шампанского, а цена как у людей.|cava|https://winefolly.com/wines/cava/;en:Cava (Spanish wine)|fz
sherry|Херес|Испания|б|||2|5|0|миндаль, солёный лимон, орех|fish salad cheese|Бывает сухим до скрипа и сладким до слёз. Читай этикетку.|jerez;xeres;tio pepe;manzanilla;amontillado;oloroso;fino sherry;sherry fino;pedro ximenez;harveys|https://winefolly.com/wines/sherry/;en:Sherry|ft
porto|Портвейн|Португалия|к|3|touriga|5|4|5|слива, сушёная вишня, шоколад, изюм|cheese choco sweet|Голубой сыр с портвейном: солёное со сладким, и все молчат от счастья.|porto;port wine;ruby port;tawny port;lbv port;tawny;late bottled vintage;offley!;grahams!|https://winefolly.com/wines/port/;en:Port wine|ft
porto_w|Белый портвейн|Португалия|б|3||||||cheese sweet|Портвейн бывает и белым. Подают холодным.|white port;white porto|en:Port wine|ft
vinhoverde|Винью Верде|Португалия|б|0||1|5|0|лайм, грейпфрут, яблоко|fish green spicy bird|«Зелёное» значит молодое: в продаже через 3–6 месяцев после сбора.|vinho verde;casal garcia|https://winefolly.com/wines/vinho-verde/;en:Vinho Verde
madeira|Мадейра|Португалия||||5|4|0|карамель, грецкий орех, апельсиновая цедра|cheese sweet|Вино, которое нагрели и не испортили. Наоборот, теперь почти бессмертно.|madeira|https://winefolly.com/wines/madeira/;en:Madeira wine|ft
tokaji|Токай Асу|Венгрия|б|3|furmint|3|5|0|мандарин, абрикос, мёд|cheese sweet|Сладкое из винограда с благородной плесенью. Голубой сыр сам подвинется ближе.|tokaji aszu;tokaj aszu;aszu;puttonyos;tokaji 5;tokaji 6|https://winefolly.com/wines/tokaji-aszu/;en:Tokaji
tokaj|Токай|Венгрия|б||furmint|||||bird fish|Фурминт. Сухой или сладкий, скажет этикетка.|tokaji;tokaj;tokay;oremus|furmint;en:Tokaji
mosel|Мозель|Германия|б||riesling|||||spicy fish bird|Рислинг с крутых склонов: лёгкий и кислый до бодрости.|mosel;bernkasteler;bernkastel;piesporter;saar|riesling;en:Mosel (wine region)
agdampw|Агдамский портвейн|Азербайджан|б|3|bayanshira rkatsiteli|||||sweet cheese|Легенда из прошлого века. На заводе говорят, внутри Баян Шира и Ркацители.|agdam portveyn;aghdam portveyn;agdam port;agdam portwain;port wine agdam;port wine aghdam;aghdam agh port;portveyn agdam;aghdam port;agdam white dessert;aghdam red port;agdam red port|https://www.xan.az/mehsullarimiz-digerleri|ft
kagor|Кагор|​|к|3|||||изюм, вишня|choco sweet|Виноградное сусло греют до 65–80 градусов, потом вино ещё выдерживают. Церковь одобряет, я тоже.|kagor;kaqor;cahors;kahor;cahor;кагор|ru:Кагор|ft
nar|Гранатовое|​|||||||гранат|sweet cheese spicy|Формально не из винограда, а из граната. Но кто у нас будет спорить с гранатом.|nar;pomegranate;granat;narli;pomegranete;nar bagi;pomegranate garden|en:Pomegranate wine
`)) PLACE[k] = { k, n, cty: cty.replace(/\u200b/g, ""), c, sw: NUM(sw), ...MIX(g), b: NUM(b), a: NUM(a), t: NUM(t), ar, tags: tags ? tags.split(" ") : [], say, sp: sp ? sp.split(";") : [], src: (src || "").split(";").filter(Boolean), fl: fl || "" };

// Области, про которые точно известны только имя и страна
const REGION = {
  Италия: "Тоскана:toscana;tuscany;maremma;bolgheri|Сицилия:sicilia;silicia;sicily;terre siciliane;sicilian|Апулия:puglia;salento;apulia|Умбрия:umbria|Фриули:friuli;collio;isonzo;friuli venezia giulia|Венето:veneto;treviso;asolo;venetian;venezia;venezie;delle venezie;trevenezie;verona;veronese;tre venezie|Пьемонт:piemonte;langhe;roero;monferrato|Абруццо:abruzzo;terre di chieti|Сардиния:sardegna;isola dei nuraghi;gallura|Альто-Адидже:alto adige;sudtirol;dolomiti|Трентино:trentino|Ломбардия:lombardia;provincia di pavia|Марке:marche|Кампания:campania;benevento;irpinia|Базиликата:basilicata;vulture|Эмилия-Романья:emilia;romagna|Лацио:lazio;frascati|Орвието:orvieto classico;orvieto|Гарда:garda;lugana",
  Франция: "Луара:loire;touraine;val de loire|Эльзас:alsace|Лангедок:languedoc;pezenas;corbieres;minervois;fitou;limoux|Пэи д’Ок:pays d oc;pays doc;pays doc igp|Гасконь:gascogne|Руссильон:roussillon|Мадиран:madiran|Бержерак:bergerac|Бандоль:bandol|Тавель:tavel|Корсика:corse",
  Испания: "Каталония:catalunya;catalonia;penedes|Ла-Манча:la mancha;mancha;castilla la mancha|Кастилия:castilla y leon;tierra de castilla;castilla|Наварра:navarra|Вальдепеньяс:valdepenas|Валенсия:valencia;utiel requena|Борха:campo de borja|Кариньена:carinena do|Торо:toro do;do toro",
  Португалия: "Дору:douro|Алентежу:alentejo;alentejano|Дан:dao|Лиссабон:lisboa;lisbon|Сетубал:setubal;peninsula de setubal",
  Германия: "Пфальц:pfalz|Рейнгессен:rheinhessen|Рейнгау:rheingau|Наэ:nahe|Баден:baden",
  "Новая Зеландия": "Мальборо:marlborough|Хокс-Бей:hawkes bay;hawke bay",
  Аргентина: "Мендоса:mendoza;tupungato;uco valley;valle de uco|Сальта:salta;cafayate",
  Чили: "Центральная долина:central valley;valle central|Майпо:maipo|Кольчагуа:colchagua|Рапель:rapel;cachapoal|Касабланка:casablanca|Мауле:maule;curico|Аконкагуа:aconcagua",
  ЮАР: "Стелленбос:stellenbosch|Западный Кейп:western cape;coastal region;paarl;robertson;swartland",
  Австралия: "Баросса:barossa|Макларен-Вейл:mclaren vale;mclaren|Юго-Восточная Австралия:south eastern australia;south east australia",
  США: "Напа:napa valley;napa|Сонома:sonoma|Калифорния:california;cali;lodi",
  Грузия: "Кахетия:kakheti;kaxeti;telavi;gurjaani;qurcaani;vazisubani;manavi",
  Турция: "Каппадокия:cappadocia;kapadokya;kapadokia|Анатолия:anatolia;anadolu|Фракия:trakya;thrace",
  Греция: "Македония:macedonia", Россия: "Крым:crimea;crimean;krim;massandra", Молдова: "Молдова:moldova;moldovei;moldovan",
};
// Страна словом на ценнике
const LANDS = { Италия: "italy;italian;italia;ita;italiya;итальянское", Испания: "spain;spanish;espana;ispaniya;esp;испанское", Франция: "france;french;fransa;fra;fr;французское", Грузия: "georgia;georgian;gurcustan;geo;грузинское", Чили: "chile;cili;chilean;cile;чилийское", Аргентина: "argentina;argentine;аргентинское", Португалия: "portugal;portuqaliya;prt;португальское", Германия: "germany;german;almaniya;deutschland;немецкое", Австралия: "australia;australian;aus;avstraliya;austra;австралийское", США: "usa;us california;американское", ЮАР: "south africa;south african;rsa;южноафриканское", "Новая Зеландия": "new zealand;nz;новозеландское", Турция: "kavaklidere;turkey;turkiye;turkish;турецкое", Молдова: "молдавское;basarabiei;casa petru;cricova", Греция: "greece;greek;греческое", Австрия: "austria;austrian;aut;австрийское", Венгрия: "hungary;венгерское", Россия: "russia;abrau durso;abrau;российское;русское", Азербайджан: "azerbaijan;azerbaycan;местное;азербайджанское" };
// Префикс штрихкода: где зарегистрирован код. Подсказка, а не доказательство
const GS1 = [[0, 139, "США"], [300, 379, "Франция"], [380, 380, "Болгария"], [400, 440, "Германия"], [460, 469, "Россия"], [476, 476, "Азербайджан"], [482, 482, "Украина"], [484, 484, "Молдова"], [485, 485, "Армения"], [486, 486, "Грузия"], [520, 521, "Греция"], [560, 560, "Португалия"], [599, 599, "Венгрия"], [600, 601, "ЮАР"], [729, 729, "Израиль"], [779, 779, "Аргентина"], [780, 780, "Чили"], [800, 839, "Италия"], [840, 849, "Испания"], [868, 869, "Турция"], [900, 919, "Австрия"], [930, 939, "Австралия"], [940, 949, "Новая Зеландия"]];

// ---------- ЧТО ГОВОРЯТ САМИ ВИНОДЕЛЬНИ ----------
// марка, адрес, строки: примета в названии|цвет|сладость|сорта|градусы|подача °C|запахи|к чему|блюда словами винодельни|сахар г/л
const LABELS = [
  ["Chabiant", /\b(chabiant|cabiant|cabian)\b/, "https://chabiant.az/ru/catalog", LINE(`
nar|pomeg||2|nar*70 saperavi*30|10||гранат|sweet cheese spicy|рокфор, десерты, острая азиатская еда|60
nuovo||к|0|saperavi madrasa|12.5|14–16||salad cheese|лёгкие закуски, овощи, молодые сыры|
raro||б|0|bayanshira*60 rkatsiteli*40|12.5||сухой абрикос, мёд, фундук, цедра|lamb fish|мясо и рыба||amber
bayan||б|0|bayanshira|12||цитрус, травы, лимон|fish bird salad|закуски, рыба, морепродукты, курица|
mtsv|mcvan|б|0|rkatsiteli*70 mtsvane*30|12||персик, дыня|||
saperavi.*cab|cab.*saperavi|к|0|saperavi*70 cab*30|13.5||гвоздика, перец|steak|красное мясо|
saperavi||к|0|saperavi|13.5||гвоздика, чёрный перец, табак|steak pasta bird|красное мясо, паста, птица|
madras|medres|р|0|madrasa|12||красные ягоды|salad fish|мясное ассорти, закуски, рыба|
madras|medres|к|0|madrasa|13||вишня, ежевика, ваниль, табак|cheese fish bird|сыры, морепродукты на гриле, белое мясо в томатном соусе|
||к|2|saperavi*80 madrasa*20|12.5||спелые фрукты, вишнёвый джем|cheese choco|выдержанные сыры и шоколад|30
||к|1|saperavi*70 madrasa*30|12.5||красные ягоды, вишня, чёрный перец|cheese steak|сыры, жареное красное мясо, десерты|15
||к|0|saperavi madrasa cab|13.5||вишня, травы, ваниль|steak lamb pasta|мясо на гриле, паста, дичь|
||б|0|rkatsiteli bayanshira|12.5||белые цветы, цитрус|salad fish bird|закуски, салат с морепродуктами, рыба, курица на гриле|4
||б|1|rkatsiteli*60 bayanshira*40|12||абрикос|cheese spicy|мягкие сыры, острое, фруктовые десерты|15
||б|2|rkatsiteli*60 mtsvane*30 bayanshira*10|11.5||маракуйя, персик|cheese sweet|выдержанные сыры и десерты|30
||р|0|madrasa*50 cab*50|12||мандарин, клубника|salad fish|колбасы, закуски, рыба|`)],
  ["Meysari", /\bm[ae][iy]s[ae]r[iy]\b/, "https://meysariwines.az/ru/products", LINE(`
sadaf|sedef|pearl||б|0|marsanne roussanne grenacheblanc clairette|13.5||персик, кумкват|fish bird pasta cheese|запечённая рыба, морепродукты, птица, паста в сливочном соусе, овощи, мягкие сыры|
bul+uri|bil+uri|bul+ur|crystal|б|0|bayanshira clairette mtsvane rkatsiteli|13.5||груша, лимон|fish bird pasta cheese|запечённая рыба, морепродукты, птица, паста в сливочном соусе, овощи, мягкие сыры|
mahru|mehru|б|0|bayanshira|12.5||миндаль, персик|fish bird salad green cheese|рыба, морепродукты, птица, свежие салаты, блюда из зелени и овощей, лёгкие закуски, мягкие сыры|
marjan|mercan|coral|к|0|marselan cinsault carignan grenache mourvedre saperavi|13.6||тимьян, ментол, чернослив|lamb bird pasta cheese|телятина, баранина, кебабы, птица на гриле, мясная пицца и паста, грибы, выдержанные сыры|
in+abi|ennabi|к|0|saperavi madrasa shirvanshahi khindogni|13.5||розмарин, чёрная слива|lamb steak cheese|красное мясо, кебабы из баранины, дичь, пряное мясо, грибы, выдержанные сыры|
makhmari|mexmeri|maxmari|velvet|к|0|marselan cinsault carignan mourvedre|13.5||ежевика, чёрная смородина, перец|lamb steak cheese|баранина и говядина на гриле, кебабы, дичь, грибы, твёрдые сыры|
asmar|esmer|brown|к|0|madrasa|14||ежевика, черника, кислая вишня|lamb dolma cheese pasta|баранина, долма, кебабы, мясная паста, овощи на гриле, сыры средней выдержки|
sanam|senem||р|0|cinsault|12||клубника, гранат, нектарин|salad fish bird pasta cheese|лёгкие закуски, свежие салаты, рыба и птица на гриле, морепродукты, пицца, мягкие сыры|`)],
  ["Savalan", /\bsavalan\b/, "https://savalan.az/products/wines/", LINE(`
al[ei]at|aliat|к|2|aleatico|13|12–14|фиалка, роза, лесные ягоды|solo salad cheese sweet|аперитив, овощные салаты, выдержанные сыры, сухофрукты, десерты|
cabernet mer|cabernet red merlot|к|2|merlot cab|12.5|14–16|спелые красные ягоды|steak cheese sweet|жареное мясо, печёная картошка, холодные закуски, выдержанные сыры, десерты|
alicante|alikante|к|0|alicante|15|16–18|ежевика, чернослив, инжир, табак|lamb steak cheese|мясо на гриле, рагу, запечённая баранина, выдержанные сыры|
ripas+ato|ripass|к|0|cab|15|16–18|ежевика, тёмный шоколад, специи|lamb pasta cheese|мясо, баранина с овощами, сыр, паста|
limited||к|0|alicante grenache syrah|13.5|16–18|сушёная слива, ежевика, бальзамик|lamb steak cheese|ягнёнок на гриле, рагу, запечённые овощи, сыры средней выдержки|
canyon|kanyon|к|0|cabfranc merlot petitverdot|12.5|16–18|ежевика, специи, табак, кедр|lamb|баранина: рёбрышки, каре, гриль|
melody|melodi|к|1||14|12–14|спелые красные ягоды, специи|plov steak cheese solo|жареное мясо с овощами, плов с сухофруктами и курицей, выдержанные сыры, десерты, аперитив|
merlot.*(sweet|sirin)|sweet.*merlot|к|3|merlot|15|14–16|шоколад, ягоды|choco sweet cheese|шоколад, выпечка, фруктовый салат, голубой сыр|
special||к|0|merlot|16.5|14–16|шоколад, вишня, чёрная смородина|sweet|в конце ужина, слегка охладив, выпечка и свежие фрукты|
nobel|nobl|к|0|alicante cab cabfranc|14|16–18|чёрные ягоды, тост, специи|steak lamb cheese|стейк, баранина, дичь, сыры|
verdot||к|0|petitverdot|13|16–18|спелые ягоды, кедр|steak cheese|мясо с ягодным соусом, телятина на гриле, дичь, твёрдые сыры|
syrah|s[ch]*iraz|к|0|syrah|14.5|16–18|сливовый джем, ежевика, специи|steak lamb|стейк, говяжье рагу, мясо на гриле|
merlot||к|0|merlot|13.5|16–18|красные ягоды, специи, дерево|steak salad cheese pasta|мясо, мясная нарезка, выдержанные сыры, паста|
elisa|eliza|б|0|chardonnay gewurz moscato|11|10–12|цитрус, ваниль|fish spicy salad|морепродукты, рыба, острая азиатская еда, закуски, салаты, суши|
chardon|sardon|б|0|chardonnay|12.5|10–12|тропические фрукты, орех|bird fish|белое мясо, морепродукты, рыба|
ri?esling|risling|б|0|riesling||10–12|мёд, цитрус|bird fish spicy salad|белое мясо, рыба, острая азиатская еда, закуски, салаты, суши|
mos[ck]ato|muscat|б|1|moscato|12|10–12|белая роза, ананас, манго|spicy plov cheese sweet solo|аперитив, острое, сладкий плов, выдержанные сыры, десерт|
sauvignon bl|sovinyon bl|б|0|sauvblanc|11.5|10–12|крыжовник, киви, скошенная трава|fish bird salad|рыба с лёгким соусом, морепродукты, курица на гриле, салаты|
tra[mn]i[mn]er||б|1|gewurz|11.5|10–12|абрикос, манго, белые цветы|bird fish spicy salad|белое мясо, рыба, острая азиатская еда, закуски, салаты, суши|
verdejo|verdeho|б|0|verdejo|12.5|10–12|цитрус, орех|bird fish spicy salad|белое мясо, рыба, острая азиатская еда, закуски, салаты, суши|
viogn|vionye|б|0|viognier|12.5|10–12|груша, полевые цветы, мёд|fish bird pasta solo|аперитив, морепродукты, ризотто с грибами, паста с овощами, курица|
rose||р|0|pinotnoir hamburg|12.5|10–12|малина, ежевика, чёрная смородина|salad fish bird solo|салаты, закуски, жирная рыба, птица, аперитив|`)],
  ["Рубаи (Az-Granata)", /\brubai\b/, "https://azgranata.az/serab/", LINE(`
rose|pink|р|0|||||||
cab||к|0|cab|||чёрная смородина, вишнёвый джем, ваниль|||
madras|medres|к|0|madrasa|||лесные ягоды, вишня, специи|||
saperavi||к|0|saperavi||||||
bayan||б|0|bayanshira|||акация, жасмин, зелёный абрикос, грейпфрут|||
rkas|rkats|б|0|rkatsiteli|||цветы, мёд, айва|||
chardon|sardon|б|0|chardonnay|||яблоко, груша|||`)],
  ["Ağsu (Az-Granata)", /\bagsu\b/, "https://azgranata.az/serab/", LINE(`
nar|pomeg|granat|||nar|12||гранат|sweet|десерты и фрукты|`)],
].map(([n, rx, src, rows]) => [n, rx, src, rows.map((r) => { // примет в строке бывает несколько, цвет стоит первым одиночным «к», «б», «р» или пустым перед сладостью
  let i = 0; while (i < r.length && !(/^[кбр]?$/.test(r[i]) && /^[0-3]?$/.test(r[i + 1] ?? "x") && i > 0)) i++;
  const [c, s, g, abv, tc, ar, tags, food, sugar, fl] = r.slice(i), re = r.slice(0, i).filter(Boolean).join("|");
  return { re: re ? new RegExp(re) : null, c, sw: NUM(s || ""), ...MIX(g), abv: +abv || null, tc: tc || "", ar: ar || "", tags: tags ? tags.split(" ") : [], food: food || "", sugar: +sugar || null, fl: fl || "" };
})]);

// ---------- СЛОВА НА ЭТИКЕТКЕ ----------
const SWEET = ["сухое", "полусухое", "полусладкое", "сладкое"];
// как пишут: точно (l) или кривой перевод магазина (x); проверено по одинаковым штрихкодам в разных магазинах и по этикеткам на фото
const SWORD = [
  [0, "l", "dry;turs;tursh;turush;quru;secco;sec;seco;trocken;сухое;сухой;суxое"], [0, "x", "sour;pickle"],
  [1, "l", "semi dry;semidry;medium dry;half dry;off dry;kemturs;kemtursh;kamturs;kamtursh;kamtush;kem turs;kem tursh;kam turs;k turs;k t;kt;halbtrocken;halbtrochen;feinherb;полусухое;полусухой"], [1, "x", "low dry;light dry;low sour;light sour;semi sour;c dry;k dry"],
  [2, "l", "semi sweet;semisweet;medium sweet;half sweet;semi dulce;semidulce;moelleux;kemsirin;kemshirin;kamsirin;kamshirin;kermeshirin;kemsir;kemshir;kamsir;kamsarin;kamshiron;kem sirin;kem shirin;kam sirin;kem sweet;k sirin;k s;ks;amabile;abboccato;lieblich;полусладкое;полусладкий"], [2, "x", "cork;cheddar;cheese;cream;cream cheese;red cream cheese;sweet cream;sweet table;light sweet;low sweet;chevron"],
  [3, "l", "sweet;sirin;shirin;dessert;desert;dolce;doux;dulce;fruchtig;late harvest;ice wine;icewine;сладкое;десертное"],
  [null, "x", "sour cream;joint;dolce gabbana;dolce gabanna;dolce gabana;dolce e gabbana"], // смысл не установлен, поэтому молчим
];
// у игристого свои слова, и «dry» тут слаще, чем «brut»
const BUB = [[0, "brut nature;pas dose;dosage zero;zero dosage", "брют натюр", "до 3 г сахара на литр, суше не бывает"], [0, "extra brut;extra gross", "экстра брют", "до 6 г сахара на литр"], [1, "extra dry;extra sec;extra seco", "экстра драй", "12–17 г сахара на литр. Название обманывает: это слаще, чем брют"],
  [0, "brut;brute;gross;брют", "брют", "до 12 г сахара на литр, сухое"], [2, "demi sec;demisec;semi seco", "деми-сек", "32–50 г сахара на литр, заметно сладкое"], [1, "dry;sec;secco", "драй", "17–32 г сахара на литр. Да, «сухое» у игристого уже сладковатое"], [3, "doux;dolce", "ду", "больше 50 г сахара на литр, совсем десерт"]];
// слово|как пишут|что значит
const TERMS = LINE(`
Крианса|crianza|Испания: выдержано не меньше года. В Риохе два года, часть в дубе.
Гран Ресерва|gran reserva;grand reserva|Испания: пять лет выдержки, из них два в дубе.
Ресерва|reserva|В Испании это три года выдержки, из них год в дубе. В других странах правила мягче, а то и вовсе никаких.
Ризерва|riserva|Италия: выдержано дольше обычного.
Reserve|reserve|Испания и Италия это слово стерегут законом. Во многих странах его пишут просто для красоты.
Ховен|joven;jove|Молодое, без долгой выдержки.
Классико|classico;clasico|Виноград из старого, исторического центра этой зоны.
Супериоре|superiore|Чуть крепче обычного, иногда и выдержано дольше.
Гран Крю|grand cru;grand cru classe;gc|Высшая ступень. В Бургундии список таких участков закреплён законом.
Премье Крю|premier cru;1er cru|Ступенька сразу под Гран Крю.
Блан де Блан|blanc de blancs;blanc de blanc|Белое только из белого винограда.
Блан де Нуар|blanc de noirs;blanc de noir;blance de noirs|Белое вино из тёмного винограда.
Миллезим|millesime;millesimato;vintage|Весь виноград одного урожая.
Фриццанте|frizzante;frizzantino|Слегка шипит.
Спуманте|spumante|По-итальянски просто «игристое».
Метод классико|metodo classico;metodo tradizionale;methode traditionnelle;methode champenoise;traditional method;metodo tradicional|Второй раз бродило прямо в бутылке, как шампанское.
Аппассименто|appassimento;appasimento|Виноград сначала подвялили, поэтому вкус гуще.
Поздний сбор|late harvest;vendemmia tardiva;vendange tardive;spatlese;auslese|Ягоду сняли позже обычного, сахара в ней больше.
Айсвайн|ice wine;icewine;eiswein|Виноград сняли замёрзшим, при минус восьми и ниже. Сладкое.
Баррик|barrique;barrel aged;oak aged;barrel;oaked|Стояло в дубовой бочке.
Сюр ли|sur lie;sur lies;sulle fecce|Держали на дрожжевом осадке.
Старые лозы|vieilles vignes;old vines;old vine;vecchie vigne;vinas viejas;alte reben;vigne vecchie|Обещают старые лозы. Насколько старые, закон не уточняет.
Кюве|cuvee|Буквально «чан»: смесь на вкус винодела.
Квеври|qvevri;kvevri;qwevri|Бродило в глиняном кувшине, закопанном в землю.
LBV|lbv;late bottled vintage|Портвейн, который продержали в дереве 4–6 лет.
Тони|tawny|Портвейн, долго живший в бочке.
Руби|ruby|Молодой яркий портвейн, бочку почти не видел.
Кошерное|kosher;koser;kasher|Сделано по правилам кашрута.
Органик|organic;organik;bio;biologico;ecologico|Виноград растили без синтетической химии.
DOCG|docg|Италия: место и правила самые строгие.
DOC|doc|Италия: место и правила записаны и проверены.
IGT|igt;igp|Известна область, правила посвободнее.
AOC|aoc;aop|Франция: место и правила записаны и проверены.
DOCa|doca;doq|Испания: высшая категория, таких областей две.
Столовое|sufre;table;table wine|Просто «столовое». Про сладость слово ничего не говорит.
Гранатовое|nar;pomegranate|Из граната, а не из винограда.
`);
// вино не из винограда и прочее
const FRUIT = { cherry: "вишня", albali: "вишня", heyva: "айва", quince: "айва", apple: "яблоко", alma: "яблоко", plum: "слива", gavali: "слива", strawberry: "клубника", peach: "персик", raspberry: "малина", blackberry: "ежевика", apricot: "абрикос", mango: "манго", passionfruit: "маракуйя", lychee: "личи" };
// чьё вино: страна известна по самой марке
const MAKERS = { Азербайджан: "savalan;seaside;montavelle;grante;qarabakh;mayseri;grand lake;hillside;chabiant;ivanovka;piano;khan;xan;meysari;meyseri;maysari;meisari;meiseri;meysary;absheron;abseron;abs;angelo;rubai;heritage;annenfeld;caspian;askeran;goygol;goy gol;karagoz;qaragoz;garagoz;karabakh;qarabag;karabag;agsu;aghsu;gabala;qebele;tovuz;seven beautiful;seven beauties;7 gozel;7 beautiful;yeddi gozel;1954;bohema;chinar;cinar;sinar;romance;sheki;seki;beloved;my beloved;sevgilim;mugam;nectarina;caravanserai;helenendorf;yelenendorf;az granata;azgranata;agdam;aghdam;qiz qalasi;maiden tower;shamakhi;samaxi;ismayilli;jemcujina;jemchujina;zhemchuzhina;zhemchuzhnaya;khan pearl;serenata rossa;nectarine;montavelli;talistan;marandi;shirvan valley;caspea;ivanov baglari;castello talistan;q s",
  Грузия: "gvariani;tbilisi;tbil vino;iveria;caucasus valley;badagoni;tbilvino;askaneli;mgaloblishvili;jujuna;khareba;mtevino;marani;teliani;sachino;shumi;telavi wine;telavuri;ranina;servati;serveti", Италия: "piccini;astoria;lamborghini;canti;terredirai;ruffino;martini;terre forti;zeni;masi;arrimondo;bartali;zonin;frescobaldi;zabu;brilla;allegrini;casa defra;bottega;danzante;donnafugata;pasqua;sensi;natuzzi;tommasi;zenato;campagnola;banfi;corvezzo;gaja;antinori;bosca;gancia;cinzano;santero;mionetto;cesari;corte giara;farnese;planeta;santa margherita;villa antinori;solaia;solaya;sassicaia;tignanello;ornellaia;masseto;luce della vite;avignonesi;collavini;paolo leo;paololeo;argiolas;prunotto;tenute rossetti;castelgreve;sartori;bertani;tormaresca;la scolca;cantina;cantine;tenuta;tenute;fattoria;feudi;michele chiarlo;fantini;umberto cesari",
  Испания: "vega sicilia;pintia;numanthia;baron de ley;segura viudas;altos ibericos;valduero;hacienda monasterio;familia valdelana;valdelana;agnvs;duquesa;antano;marques de caceres;marques de riscal;protos;bodegas lan;freixenet;torres;campo viejo;garcia carrion;mayor de castilla;vina esmeralda;faustino;codorniu;jaume serra", Франция: "louis latour;domaines ott;alexis lichine;doudet naudin;casa saint pierre;gerard bertrand;calvet;maison castel;le temps;les terres;montfrin;chenet;j p chenet;jp chenet;luc belaire;thomas barton;louis jadot;joseph drouhin;m chapoutier;chapoutier;guigal;lacheteau;mouton cadet;francois tissot;barton guestier", ЮАР: "aaldering;tall horse;balance;twiga;nederburg;ayama;two oceans", Аргентина: "chandon brut prosecco;chandon;serbal;finca flichman;alambrado;fuzion;aruma;trapiche;norton;terrazas;catena;zuccardi;caballo cimarron", Чили: "terramater;mapu;el campo;colores;los boldos;concha y toro;casillero del diablo;santa rita;montes;almaviva;chadwick;sena;frontera;santa carolina;cono sur", Германия: "henkell;herbstlicht;das ist;deinhard;schloss", Австралия: "jacobs creek;jacob creek;yellow tail;lindemans;lindeman;penfolds;19 crimes;karlu karlu;hardys;wolf blass", "Новая Зеландия": "brancott;sileni;kim crawford;cloudy bay;oyster bay;villa maria", США: "carlo rossi;barefoot;robert mondavi;woodbridge;gallo;beringer", Россия: "abrau durso;abrau;fanagoria", Португалия: "mateus;casal garcia" };

// ---------- УЗНАТЬ БУТЫЛКУ ----------
const wkey = (s) => norm(s).replace(/[^a-z0-9а-яй]+/g, " ").trim();
let WD = null;
function wdict() { // словарь: сочетание слов → что это. Длинные сочетания проверяются раньше коротких
  if (WD) return WD;
  const m = new Map(), first = new Map(), one = {};
  const put = (kind, key, list) => { for (const s of list) { const k = wkey(s); if (!k) continue; const w = k.split(" "); if (!m.has(k)) m.set(k, []); m.get(k).push([kind, key]); first.set(w[0], Math.max(first.get(w[0]) || 0, w.length)); if (w.length < 2 && k.length > 6 && "gp".includes(kind)) (one[k[0]] ||= []).push(k); } };
  for (const g of Object.values(GRAPE)) put("g", g.k, [...g.sp, ...g.n.split(/[()]/)]);
  for (const p of Object.values(PLACE)) { put("p", p.k, [...p.sp.filter((x) => !x.endsWith("!")), ...(p.k.endsWith("_w") ? [] : [p.n])]); put("q", p.k, p.sp.filter((x) => x.endsWith("!"))); }
  for (const [c, l] of Object.entries(REGION)) for (const r of l.split("|")) { const [n, sp] = r.split(":"); put("r", `${c}|${n}`, [n, ...sp.split(";")]); }
  for (const [c, l] of Object.entries(LANDS)) put("c", c, [c, ...l.split(";")]);
  for (const [c, l] of Object.entries(MAKERS)) put("m", c, l.split(";"));
  SWORD.forEach(([v, how, l], i) => put("s", i, l.split(";"))); BUB.forEach(([, l], i) => put("b", i, l.split(";")));
  TERMS.forEach(([, sp], i) => put("t", i, sp.split(";"))); for (const [k, v] of Object.entries(FRUIT)) put("f", v, [k]);
  put("x", "amber", ["amber", "orange wine", "orange", "янтарное", "оранжевое"]); put("x", "qvevri", ["qvevri", "kvevri", "qwevri"]);
  return WD = { m, first, one };
}
const FUZZ = new Map();
const nearly = (a, b, gap) => { // слова расходятся одним куском не длиннее gap букв
  const m = Math.min(a.length, b.length); let i = 0, j = 0;
  while (i < m && a[i] === b[i]) i++;
  while (j < m - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  return Math.max(a.length, b.length) - i - j <= gap;
};
function fuzzy(w) { // опечатка в длинном слове: «kindzmarauly», «montepulcano»
  if (!FUZZ.has(w)) { const l = wdict().one[w[0]] || []; FUZZ.set(w, l.find((k) => nearly(w, k, 1)) || (w.length > 9 && l.find((k) => nearly(w, k, 2))) || null); }
  return FUZZ.get(w);
}
function wparse(text, typo = true) { // → [[вид, ключ, как написано], …]
  const t = wkey(text).split(" "), { m, first } = wdict(), out = [];
  for (let i = 0; i < t.length;) {
    let hit = null, n = Math.min(first.get(t[i]) || 0, t.length - i);
    for (; n > 0; n--) { hit = m.get(n === 1 ? t[i] : t.slice(i, i + n).join(" ")); if (hit) break; }
    if (!hit && typo && t[i].length > 6 && !/\d/.test(t[i])) { const f = fuzzy(t[i]); if (f) { hit = m.get(f); n = 1; } }
    if (hit) { const as = t.slice(i, i + n).join(" "); for (const [k, v] of hit) out.push([k, v, as]); i += n; } else i++;
  }
  return out;
}
const land = (b) => { const s = String(b || ""); if (s.length < 12) return ""; const n = +s.padStart(13, "0").slice(0, 3); return GS1.find(([a, z]) => n >= a && n <= z)?.[2] || ""; };
const COL = { красное: "к", белое: "б", розовое: "р" }, COLN = { к: "красное", б: "белое", р: "розовое" };
const FZ = /\b(playful|sampan|oynaq|oynak|sparkling|spumante|gross)\b|\bfranciacorta\b/, STILL = /\b(saperavi|madrasa|medrese|aligote)\b.*\b(sour|dry|turs|k[ea]m\w+)\b/;
const WEAK = /\b(heritage|romance|piano|angelo|seaside|mugam|caspian|khan|xan|goygol|chinar|cinar|sinar|beloved|agsu|gabala|karabakh)\b/; // эти слова бывают и в чужих названиях
const VAGUE = new Set(["bordeaux", "bourgogne", "bourgogne_w", "rhone", "alaz", "passito", "asti"]); // если рядом есть место поточнее, берём его
const NOWINE = /\b(sake|choya|umeshu|soju|tamnavulin|kavalan|courvoisier|grappa|vodka|whisky|whiskey|glade|waffles?|tadim)\b/i; // лежит на винной полке по ошибке
const SEEN = [[/\bbadagoni\b.*\bpirosman/, 1], [/\babs pink chevron\b/, 1], [/\bkarabakh surah\b/, 0]]; // сладость прочитал на этикетке с фото, магазины пишут её вразнобой
// переводчики магазинов в ударе; что стоит на бутылке, видно по фото и по соседним магазинам
const ODD = [[/\bgross\b/, "Gross", "переводчик решил, что «Brut» это про вес."], [/\bcheap\b/, "Cheap", "так перевели имя «Arzanà». Вино как раз не из дешёвых."], [/\bplayful\b/, "Playful", "это «oynaq», игристое. Характер ни при чём."], [/\bsurah\b/, "Surah", "это сорт Сира, просто с ошибкой."]];
const WC = new WeakMap(); // разобранное держим отдельно, чтобы не попало в память телефона
const hasGrape = (w, k) => !w.nar && w.g.includes(k) && (w.named || w.g.length === 1 || w.pc?.[k] >= 50), base = (k) => (k || "").replace(/_w$/, "");
function wineInfo(p) {
  if (!p || (p.t !== "вино" && p.t !== "игристое") || NOWINE.test(p.n)) return null;
  let w = WC.get(p); if (!w) WC.set(p, w = readWine(p)); return w;
}
function readWine(p) {
  const key = wkey(p.n), hits = wparse(p.n), of = (k) => [...new Set(hits.filter((h) => h[0] === k).map((h) => h[1]))];
  // магазины путают полки: «oynaq» и «sampan» лежат в вине, а тихое саперави среди игристых
  const fz0 = FZ.test(key) || (p.t === "игристое" && !(STILL.test(key) && !/brut|extra|demi/.test(key)));
  const w = { g: [], pl: null, reg: "", cty: "", sure: false, c: COL[p.wc] || "", sw: null, how: "", word: "", fz: fz0, ft: false, amber: false, nar: false, fruit: "", b: null, a: null, t: null, ar: "", tags: {}, row: null, terms: [], yr: null, abv: p.a || null, tc: "", say: "", src: [] };
  if (fz0 && !w.c) w.c = /\b(rose|rosato|rosado|pink|cehrayi|розовое)\b/.test(key) ? "р" : /\b(red|(?<!ponte )rosso|rouge|qirmizi|красное)\b/.test(key) ? "к" : /\b(white|bianco|blanc|blanco|ag|белое)\b/.test(key) ? "б" : "";
  if (/\bchiaretto\b|\bcerasuolo d abruzzo\b/.test(key)) w.c = "р"; // розовые, хотя магазины ставят их к красным
  // что написано
  let gr = of("g"), pls = of("p"); const brand = !pls.length && !fz0 ? of("q").filter((k) => !w.c || PLACE[k].c === w.c) : []; if (brand.length) pls = brand; const regs = of("r"), ms = of("m"); if (/\btoro\b/.test(key) && !pls.length && !fz0 && w.c !== "б" && w.c !== "р" && (p.b || []).some((b) => land(b) === "Испания")) pls = ["toro"]; // «Toro» ещё и просто бык, поэтому нужен испанский код
  if (pls.includes("mabruzzo") || pls.includes("nobile")) gr = gr.filter((g) => g !== "montepulciano");
  if (pls.includes("kagor") && /\bcahors?\b/.test(key) && (gr.includes("malbec") || of("c").includes("Франция") || (p.b || []).some((b) => land(b) === "Франция"))) pls = pls.map((x) => (x === "kagor" ? "cahors" : x));
  if (pls.includes("porto") && w.c === "б") pls = pls.map((x) => (x === "porto" ? "porto_w" : x));
  if (pls.includes("agdampw")) pls = ["agdampw"];
  if (w.c === "б") gr = [...new Set(gr.map((g) => (g === "grenache" ? "grenacheblanc" : g)))]; // «Grenache» в белом вине значит белый Гренаш
  w.nar = pls.includes("nar"); pls = pls.filter((x) => x !== "nar");
  if (!w.c) { const cs = new Set(gr.map((g) => GRAPE[g].c)); if (cs.size === 1 && !fz0) w.c = [...cs][0]; } // «Rosé» и «red» учтены раньше, остаётся сорт
  let pl = pls.find((x) => !VAGUE.has(x)) || pls[0] || null;
  if (pl && (w.c === "б" || (!w.c && pl === "bourgogne" && gr.includes("chardonnay"))) && PLACE[pl + "_w"]) pl += "_w";
  if (pl && !w.c && !fz0 && !PLACE[pl.replace(/_w$/, "") + "_w"]) w.c = PLACE[pl].c;
  // сладость
  const bub = fz0 ? hits.filter((h) => h[0] === "b").map((h) => BUB[h[1]]) : [], sws = hits.filter((h) => h[0] === "s").map((h) => [...SWORD[h[1]], h[2]]).filter((s) => !(fz0 && bub.length && s[0] === 0));
  if (/yelenendorf|helenendorf/.test(key) && !ms.length) ms.push("Азербайджан"); const xs = of("x"), local = ms.includes("Азербайджан") || p.cc === "AZ";
  if (xs.includes("amber") && (w.c === "к" || (local && !/raro|orange/.test(key)))) sws.push([2, "x", "", "amber"]); // «red amber» у местных значит кямширин
  else if (xs.length && w.c !== "к" && w.c !== "р") w.amber = true;
  const known = sws.filter((s) => s[0] !== null), semi = known.find((s) => s[0] === 1 || s[0] === 2) || known[0];
  if (semi) { w.sw = semi[0]; w.how = semi[1] === "l" ? "label" : "shop"; w.word = semi[3]; }
  if (bub.length) { const b = bub[0]; w.bub = b; if (!semi || semi[0] === 0) { w.sw = b[0]; w.how = "label"; w.word = b[2]; } }
  // что говорит сама винодельня
  for (const [name, rx, src, rows] of LABELS) {
    if (!rx.test(key) || fz0) continue;
    const r = rows.find((r) => (r.re ? r.re.test(key) : true) && (!w.c || !r.c || r.c === w.c) && (r.re ? (w.sw === null || r.sw === null || Math.abs(w.sw - r.sw) < 2) : w.c && w.sw !== null && r.sw === w.sw && !w.nar && !gr.length && !pl));
    if (r) { w.row = { name, src, ...r }; break; }
  }
  if (w.row) {
    const r = w.row; gr = r.g.filter((g) => GRAPE[g]).length ? r.g.filter((g) => GRAPE[g]) : gr;
    if (r.g.includes("nar")) w.nar = true; if (r.fl === "amber") w.amber = true; if (!w.c && r.c) w.c = r.c;
    if (w.sw === null && r.sw !== null) { w.sw = r.sw; w.how = "maker"; } w.abv ||= r.abv; w.tc = r.tc; w.ar = r.ar;
  }
  // сорт, место, страна
  if (w.row && pl !== "agdampw") pl = null;
  const P = pl && PLACE[pl]; w.pl = pl;
  const clash = P && P.c && w.c && P.c !== w.c && !(w.c === "р") && !fz0; // белое из «красного» места: сорта и шкалы места не годятся
  w.g = gr.length ? gr : P && !clash ? [...P.g] : []; w.named = gr.length > 0; w.pc = w.row ? w.row.pc : gr.length ? {} : P?.pc || {};
  if (w.nar) w.g = w.g.filter((g) => gr.includes(g));
  if (P) { w.ft = P.fl === "ft"; if (P.sw !== null && (w.sw === null || (w.how === "shop" && w.sw !== P.sw)) && !clash && (!fz0 || P.fl === "fz")) { w.sw = P.sw; w.how = "place"; } } // «Sachino Sour»: правило места важнее кривого перевода
  const seen = SEEN.find(([rx]) => rx.test(key)); if (seen) { w.sw = seen[1]; w.how = "place"; }
  w.fruit = !gr.length && !pl && !w.nar ? of("f")[0] || "" : ""; if (w.nar && of("f")[0]) w.fruit = of("f")[0];
  const [rc, rn] = (regs[0] || "").split("|"); w.reg = rn || "";
  const codes = [...new Set((p.b || []).map(land).filter(Boolean))], mk = ms.length > 1 && WEAK.test(key) ? ms.find((m) => m !== "Азербайджан") : ms[0];
  w.cty = P?.cty || (mk === "Азербайджан" && !w.named && !rc ? mk : "") || (mk === "Азербайджан" && rc ? (w.reg = "", mk) : rc) || of("c").find((c) => c !== "Россия") || mk || of("c")[0] || (w.row && !P ? "Азербайджан" : "") || (p.cc === "AZ" ? "Азербайджан" : ""); w.sure = !!w.cty;
  if (P?.cty && rc && rc !== P.cty) w.reg = "";
  if (/\babrau\b/.test(key) && !P?.cty) { w.cty = codes[0] || (/bayan|madras|medres|1870|seki|sheki/.test(key) ? "Азербайджан" : "Россия"); w.sure = codes.length > 0; } // «Абрау» разливают и в России, и у нас
  if (!w.cty && codes.length === 1) w.cty = codes[0];
  const foreign = w.cty && w.cty !== "Азербайджан" && !local;
  if (w.sw === null && !fz0 && foreign && !w.ft && !w.nar && !w.fruit && !w.g.includes("moscato") && !w.g.includes("aleatico") && !/appas+imento|passito/.test(key) && (!["Грузия", "Молдова", "Россия"].includes(w.cty) || w.named)) { w.sw = 0; w.how = "guess"; }
  // шкалы: место важнее сорта, у смеси среднее, у розового и янтарного своё
  const G = w.g.map((g) => GRAPE[g]), share = (g) => w.pc[g.k] || 100 / G.length;
  const mean = (f) => { const v = G.filter((g) => g[f] !== null), s = v.reduce((x, g) => x + share(g), 0); return s >= 50 ? Math.round(v.reduce((x, g) => x + g[f] * share(g), 0) / s * 2) / 2 : null; };
  const own = P && !clash && (P.b ?? P.a ?? P.t) !== null && (!fz0 || P.fl === "fz");
  if (w.amber) { w.b = 4; w.a = 4; w.t = 3; w.scale = "янтарное"; }
  else if (own && (w.c !== "р" || P.c === "р" || fz0)) { w.b = P.b; w.a = P.a; w.t = P.t; w.scale = P.n; }
  else if (w.c === "р") w.t = 0;
  else if (!fz0 || w.g.includes("lambrusco")) { w.b = mean("b"); w.a = mean("a"); w.t = mean("t"); w.scale = w.b !== null || w.a !== null ? "сорт" : ""; if (w.c === "б" && G.some((g) => g.c === "к")) w.b = w.a = w.t = null; }
  if (w.sw >= 2 && w.scale === "сорт") { if (w.t > 0) w.t = Math.max(0, w.t - 1); if (w.a > 1) w.a -= 1; } // сахар прячет терпкость и кислинку
  if (!w.ar) w.ar = P && P.ar && !clash && w.c !== "р" ? P.ar : w.c === "р" || w.nar || (fz0 && !w.g.includes("lambrusco") && !w.g.includes("moscato")) ? P?.c === w.c ? P?.ar || "" : "" : G.length ? [...new Set((G.length === 1 ? G[0].ar : G.slice(0, 3).map((g) => g.ar.split(", ").slice(0, 2).join(", ")).join(", ")).split(", ").filter(Boolean))].slice(0, 5).join(", ") : "";
  // к чему подходит: кто посоветовал
  const tag = (l, who) => l.forEach((x) => (w.tags[x] ||= who));
  if (w.row) tag(w.row.tags, "maker"); if (P && !clash && !(w.c === "р" && P.c === "к")) tag(P.tags, "place");
  if (P && P.tags.length && !clash) { /* место уже сказало своё */ } else if (w.sw === null || w.sw < 2) { if (w.c !== "р") for (const g of G.slice(0, w.row ? 1 : 2)) tag(g.tags, "grape"); } else for (const g of G.filter((g) => g.c === "б" || g.k === "aleatico" || g.k === "lambrusco").slice(0, 2)) tag(g.tags, "grape");
  // мелочи
  const y = (p.n.match(/(?<![\d.,])(20[0-2]\d)(?![\d.,]*\s*(?:ml|мл))(?!\d)/) || [])[1]; if (y >= 2003 && y <= new Date().getFullYear()) w.yr = +y;
  w.terms = [...new Set(hits.filter((h) => h[0] === "t").map((h) => h[1]))].map((i) => TERMS[i]).filter(([n]) => !(n === "Гранатовое") && !(n === "Квеври" && !w.amber) && !(n === "Миллезим" && fz0 && p.v === 0));
  w.src = [...(w.row ? [w.row.src] : []), ...(P ? P.src : []), ...G.slice(0, 2).flatMap((g) => g.src)].filter((x, i, a) => a.indexOf(x) === i);
  w.odd = ODD.filter(([rx]) => rx.test(key)).map(([, n, t]) => [n, t]);
  w.known = !!(w.g.length || w.pl || w.row || w.nar);
  const mw = (hits.find((h) => h[0] === "m" || h[0] === "q") || [])[2] || "";
  w.mk = pl === "agdampw" ? "agdam" : w.row ? w.row.name : /valdelana|duquesa|agnvs|agnus/.test(mw) ? "valdelana" : mw; // «Duquesa», «Agnvs» и «Valdelana» — одна винодельня
  return w;
}

// ---------- К ЧЕМУ ВИНО ----------
// правила сочетаний: winefolly.com (в том числе разбор ближневосточной кухни) и Википедия «Wine and food pairing»
// ключ|как зовём|корни слов в вопросе|правило
const DISH = Object.fromEntries(LINE(`
lamb|Кебаб, баранина|кебаб;шашлык;люля;баран;ягн;тика;садж;бозбаш;пити;кюфт;джыз;донер;шаур;мангал;барбек;грил;ребрышк|Жир и белок смягчают терпкость, поэтому к баранине берут плотное красное. Чем жирнее мясо, тем смелее.
steak|Стейк, говядина|стейк;говяд;телят;дич;бургер;ростбиф;мяс;оленин|Чем мощнее мясо, тем плотнее вино. Лёгкое рядом со стейком просто потеряется.
plov|Плов|плов|Плов жирный и ароматный: кислинка режет масло, а капля сахара дружит с курагой и изюмом.
dolma|Долма, баклажаны|долм;баклаж;овощ;аджапсандал;сарм;перец;перцы;гриб|К долме и баклажанам красное без лишней терпкости. Розовое и лёгкое белое тоже свои люди.
bird|Курица, индейка|куриц;куре;куря;цыпл;индейк;индюш;лявянг;птиц;чыхыртм;гус;утк;табака;белое мясо;кролик;крольч;свин|Птица нежная: белое поплотнее или красное помягче.
fish|Рыба, креветки|рыб;балык;кревет;лосос;семг;тунец;тунц;сибас;дорад;осетр;форел;кутум;морепрод;икр;мидии;устриц;краб;кальмар;сельд|Белое с кислинкой работает как лимон. А терпкое красное с рыбьим жиром отдаёт железом.
green|Кутабы, зелень|кутаб;зелен;зелён;довг;щавел;шпинат|К зелени самое травяное: Совиньон Блан, Вердехо, Альбариньо. Они и сами пахнут огородом.
salad|Оливье, закуски|оливье;салат;закуск;цезар;винегрет;холодец;нарезк;чипс;соленья;колбас;ассорти;праздничн;новогод;новый год;новому году|Пузырьки и кислинка режут майонез и соль. Поэтому к оливье игристое, и не только в Новый год.
pasta|Паста, пицца|паст;пицц;спагет;лазан;макарон;болонь;хинкал;гюрз;дюшбар;хангял;хенгял;пельмен;ризотто|Томатный соус кислый, и вину рядом нужна своя кислинка. Лучше всех это умеют итальянцы.
cheese|Сыр|сыр;брынз;моцарел;хачапур;пармез;мотал;чеддер;камамбер;бри ;гауд;рокфор;горгонзол|Твёрдому выдержанному плотное красное, козьему и брынзе Совиньон Блан, голубому сладкое.
spicy|Острое, суши|остр;суши;ролл;карри;тайск;китайск;кимчи;чили;азиат;вок|Сахар гасит остроту, а градус её раздувает. Ароматное и чуть сладкое тут лучше сухого и крепкого.
sweet|Пахлава, десерт|пахлав;шекербур;десерт;торт;к слад;фрукт;морожен;пирог;пирож;халв;печенье;бадамбур;выпечк|Вино должно быть слаще десерта. Иначе покажется кислым, и виноватым окажусь я.
choco|Шоколад|шокол;брауни;трюфел;конфет|Сухое красное с шоколадом горчит. Выручают портвейн и сладкое красное.
solo|Просто так|просто так;без еды;аперитив;под разговор;под сериал;под кино;посидеть;без повод;на вечер|Без еды терпкость заметнее, поэтому бери помягче.
`).map(([k, n, w, rule]) => [k, { k, n, w: w.split(";"), rule }]));
// цвет: красное, белое, розовое, игристое | сладость: сухое, полусухое, полусладкое, сладкое | плотность, кислинка, терпкость: [к чему стремиться, как важно]
const FIT = {
  lamb: [[3, 0.4, 1.4, 1], [1, 0.3, -1.2, -3], [4.5, 0.5], [4, 0.2], [4, 0.4]], steak: [[3, 0, 0.5, 0.2], [1, 0.2, -1.2, -3], [5, 0.6], [4, 0.1], [4.5, 0.4]],
  plov: [[1.4, 2.5, 2.4, 1.2], [0.6, 1.1, 0.3, -1.5], [2.5, 0.3], [4, 0.3], [0.5, 0.5]], dolma: [[2.6, 1.4, 2.2, 1.1], [1, 0.4, -0.8, -2.5], [3.5, 0.3], [4, 0.3], [2, 0.4]],
  bird: [[2, 2.6, 2, 1.4], [1, 0.5, -0.6, -2.5], [3, 0.4], [4, 0.2], [0.5, 0.5]], fish: [[0, 3, 1.6, 2.1], [1, 0.4, -0.9, -2.5], [2, 0.3], [5, 0.5], [0, 0.9]],
  green: [[-0.5, 3, 1.8, 1.4], [1, 0.2, -1, -3], [2, 0.3], [5, 0.6], [0, 0.8]], salad: [[0.3, 2, 2.2, 3.9], [1, 0.5, -0.5, -2], [1.5, 0.3], [5, 0.3], [0, 0.7]],
  pasta: [[3, 1.2, 1.4, 0.8], [1, 0.3, -1, -3], [4, 0.2], [4.5, 0.5], [3.5, 0.2]], cheese: [[2.4, 2.1, 1, 1.5], [0.8, 0.3, 0.5, 1.3], [4, 0.15], [4.5, 0.2], [3, 0]],
  spicy: [[0, 2.6, 2.2, 2.2], [0.2, 1.3, 1, 0], [1.5, 0.3], [4.5, 0.2], [0, 1]], sweet: [[0.7, 1.6, 0.6, 1], [-3, -1.2, 1, 3], [3, 0], [3, 0], [0, 0.1]],
  choco: [[2.4, -0.6, 0, -0.4], [-1.5, -0.6, 1.6, 2.6], [4, 0.2], [3, 0], [2, 0.1]], solo: [[1.5, 2, 2.1, 2.4], [0.6, 0.8, 0.6, -0.4], [2, 0.3], [3.5, 0.1], [0.5, 0.6]],
};
const AROMA = new Set(["gewurz", "moscato", "riesling", "viognier", "torrontes", "aleatico"]);
function dishScore(w, d) { // насколько вино подходит к блюду, без цены и популярности
  const [cs, ss, B, A, T] = FIT[d]; let s = w.fz ? cs[3] : cs[{ к: 0, б: 1, р: 2 }[w.c] ?? 1] - (w.c ? 0 : 0.8);
  s += w.sw === null ? ss.reduce((a, b) => Math.min(a, b)) * 0.25 : ss[w.sw] * (w.how === "guess" ? 0.8 : 1);
  const near = (v, [goal, k], miss) => { s -= v === null ? miss * k : Math.abs(v - goal) * k; };
  const bub = w.fz || w.c === "р"; near(w.b ?? (bub ? 1.5 : null), B, 1.4); near(w.a ?? (bub ? 4 : null), A, 1.4); near(w.t ?? (w.c !== "к" ? 0 : null), T, w.c === "к" ? 1.6 : 1);
  const who = w.tags[d]; s += who === "maker" ? 2.4 : who === "place" ? 1.8 : who === "grape" ? 1.6 : 0;
  if (w.ft && !["sweet", "choco", "cheese"].includes(d)) s -= 3; // креплёное не к горячему
  if (w.nar && !["sweet", "cheese", "spicy", "solo", "choco"].includes(d)) s -= 1.5;
  if (d === "plov" && w.g.some((g) => AROMA.has(g))) s += 0.8;
  if (d === "spicy" && w.abv > 14) s -= 0.8;
  if (d === "fish" && w.c === "к" && w.t >= 3) s -= 2;
  if (d === "solo" && w.abv > 14.5) s -= 0.6;
  return w.known ? s : s - (w.fz && w.bub ? 0.3 : 1); // «Brut» говорит о вкусе достаточно и без сорта
}
const foodFor = (food, d) => { const l = food.split(", "), h = l.filter((x) => DISH[d].w.some((k) => x.includes(k))); return (h.length ? h : l).join(", "); };
function dishWhy(w, d) { // одной фразой, почему именно оно
  if (w.tags[d] === "maker") return `<span class="good">Винодельня советует:</span> ${esc(foodFor(w.row.food, d) || "к этому блюду")}`;
  const heavy = w.b >= 4, tan = w.t >= 3.5, sour = w.a >= 4, aroma = w.g.some((g) => AROMA.has(g)), sweetish = w.sw === 1 || w.sw === 2;
  const own = {
    lamb: w.fz ? "пузырьки режут жир" : tan && heavy ? "плотное и терпкое, жир его смягчит" : heavy ? "плотное, дым с мангала не перебьёт" : w.c === "р" ? "свежее, если на улице жарко" : "",
    steak: tan && heavy ? "плотное и терпкое, как раз под мясо" : heavy ? "хватит плотности на стейк" : "",
    plov: aroma ? "ароматное, с шафраном поладит" : w.sw === 1 ? "капля сахара к кураге и изюму" : sour ? "кислинка режет масло" : w.c === "р" ? "лёгкое, рис не забьёт" : "",
    dolma: w.c === "к" && w.t !== null && w.t <= 3 ? "мягкое, начинку не забьёт" : w.c === "р" ? "розовое с баклажаном дружит" : sour ? "кислинка освежит" : "",
    bird: w.c === "б" && w.b >= 3 ? "белое поплотнее, птице в самый раз" : w.c === "к" && w.t !== null && w.t <= 2 ? "красное, но мягкое" : sour ? "свежее, мясо не забьёт" : "",
    fish: sour && w.c !== "к" ? "кислинка вместо лимона" : w.fz ? "пузырьки к солёному и жареному" : "",
    green: w.g.includes("sauvblanc") ? "само пахнет зеленью" : sour ? "свежее и кислое, под зелень" : "",
    salad: w.fz ? "пузырьки режут майонез" : sour ? "кислинка бодрит закуску" : w.c === "р" ? "розовое к холодному столу" : "",
    pasta: sour && w.c === "к" ? "кислинка под томатный соус" : sour ? "к белому соусу и морепродуктам" : "",
    cheese: w.sw === 3 ? "сладкое к голубому сыру" : w.c === "к" && heavy ? "к твёрдому, выдержанному" : sour && w.c === "б" ? "к брынзе и козьему" : w.fz ? "к мягкому, вроде бри" : "",
    spicy: w.sw >= 1 ? "сахар гасит остроту" : aroma ? "ароматное, пряность не потеряет" : sour ? "свежее, без терпкости" : "",
    sweet: w.sw === 3 ? "слаще десерта, так и надо" : w.sw === 2 ? "к фруктам и несладкой выпечке" : "", choco: w.sw >= 2 && w.c === "к" ? "сладкое красное, шоколад не загорчит" : w.ft ? "креплёное шоколада не боится" : "",
    solo: w.fz ? "пузырьки еды не требуют" : w.t !== null && w.t <= 1 ? "мягкое, идёт и без еды" : sweetish ? "сахар сгладит углы" : "",
  }[d];
  const src = w.tags[d] === "place" && PLACE[w.pl] ? `${PLACE[w.pl].n}: к этому и берут` : w.tags[d] === "grape" ? `${GRAPE[w.g.find((g) => GRAPE[g].tags.includes(d)) || w.g[0]].n} это любит` : "";
  return [src, own].filter(Boolean).join(", ") || (w.known ? "по стилю подходит" : "сорт не указан, сужу по цвету");
}
const topDishes = (w, n = 4) => Object.keys(FIT).map((d) => [d, dishScore(w, d)]).filter(([d, s]) => s > 2.2 || w.tags[d] === "maker").sort((a, b) => b[1] - a[1]).slice(0, n).map(([d]) => d);
const WINES = () => CAT.products.filter((p) => p.img && p.v >= 600 && p.v <= 1000 && wineInfo(p));
const maker = (p) => { const m = wineInfo(p)?.mk; if (m) return m; const w = wkey(p.n).split(" ").filter((x) => !/^(wine|vino|caxir|cakhir|sherab|sharab|red|white|rose|qirmizi|ag|the|chateau|ch|domaine|villa|casa|cantina|tenuta|marchesi|mc|geo|serab)$/.test(x)); return (w[0] || "").replace(/[aeiouy]/g, ""); }
let MED = null; // обычная цена по местам, чтобы не советовать «шампанское за 44 маната» из одного магазина
function fishy(p, w) {
  if (!MED || MED.of !== CAT.products) {
    const m = {}; for (const x of WINES()) { const k = wineInfo(x).pl; if (k) (m[k] ||= []).push(x.min); }
    MED = { of: CAT.products, m: Object.fromEntries(Object.entries(m).filter(([, l]) => l.length > 4).map(([k, l]) => [k, l.sort((a, b) => a - b)[l.length >> 1]])) };
  }
  return p.c < 2 && w.pl && p.min < (MED.m[w.pl] || 0) * 0.45;
}
function pickWines(o, n = 5) { // o: { d, c, sw, max, g, pl, cty, like }
  if (o.d === "cheese" && !o.c && !o.sw && !o.g && !o.pl) { // сыр сыру рознь: твёрдому красное, козьему белое, голубому сладкое
    const parts = [["к", 0, 2], ["б", 0, 2], ["", 3, 1]].map(([c, sw, k]) => pickWines({ ...o, c, sw: String(sw), g: "" }, Math.ceil(k * n / 5)));
    return [parts.flatMap((x) => x[0]), parts.reduce((a, x) => a + x[1], 0)];
  }
  const l = [], money = 0.7 + Math.min(1.5, Math.max(0, (Math.min(o.max, 150) - 30) / 60)), ref = Math.min(o.max, 150);
  for (const p of WINES()) {
    if (p.min > o.max) continue; const w = wineInfo(p); if (fishy(p, w)) continue;
    if (o.c && (o.c === "и" ? !w.fz : w.fz || w.c !== o.c)) continue;
    if (o.sw !== "" && o.sw !== undefined && w.sw !== +o.sw) continue;
    if (o.g && !hasGrape(w, o.g)) continue; if (o.pl && base(w.pl) !== o.pl) continue; if (o.cty && w.cty !== o.cty) continue;
    if (!o.d && !o.like && w.ft) continue;
    const s = (o.like ? likeScore(w, o.like) : o.d ? dishScore(w, o.d) : (w.known ? 1.5 : 0) + (w.row ? 0.6 : 0)) + Math.log10(p.c + 1) * 0.8 - (p.c < 2 ? 0.8 : p.c < 3 ? 0.3 : 0) + Math.min(1, p.min / ref / 0.7) * money; // одинокий магазин: и найти труднее, и цену не проверить
    if (s > -5) l.push({ p, w, s });
  }
  l.sort((a, b) => b.s - a.s); const mk = new Map(), gr = new Map(), names = new Set(), cap2 = o.g || o.pl ? 99 : 2;
  return [l.filter(({ p, w }) => {
    const m = maker(p), g = w.pl || w.g[0] || ""; // одна винодельня, один совет; один сорт не чаще двух раз
    if ((mk.get(m) || 0) >= 1 || (g && (gr.get(g) || 0) >= cap2) || names.has(p.g)) return false;
    mk.set(m, 1); gr.set(g, (gr.get(g) || 0) + 1); names.add(p.g); return true;
  }).slice(0, n), l.length];
}
const homeWines = (d) => S.bar.filter((b) => b.level !== "empty" && (b.t === "вино" || b.t === "игристое")).map((b) => ({ b, w: wineInfo(BY.get(b.pid) || b) })).filter(({ w }) => w && dishScore(w, d) > 3).sort((a, b) => dishScore(b.w, d) - dishScore(a.w, d));

// ---------- КАК ПОДАВАТЬ И ХРАНИТЬ ----------
// температуры и сроки: Википедия «Wine tasting», WSET, winefolly.com
const DEC = new Set(["aglianico", "cab", "mourvedre", "montepulciano", "nebbiolo", "nerodavola", "petitverdot", "pinotage", "syrah", "tempranillo", "xinomavro", "saperavi"]);
function serve(w) {
  const red = w.c === "к" && !w.fz, light = w.b !== null && w.b <= 3 && (w.t ?? 5) <= 2;
  const deg = w.tc || (w.ft ? "12–15" : w.amber ? "12–15" : w.fz ? (w.c === "к" || w.g.includes("lambrusco") ? "10–12" : "6–10") : red ? (w.sw >= 2 ? "12–16" : light ? "12–15" : "15–18") : w.sw === 3 ? "6–10" : w.c === "р" ? "10–12" : w.b >= 3 ? "10–13" : "7–12");
  const air = red && !w.ft && (w.sw === null || w.sw < 2) && !w.g.includes("frappato") ? (w.g.some((g) => DEC.has(g)) ? "Открой за час, пусть подышит" : "Полчаса подышать не помешает") : "";
  const keep = w.ft ? [28, "до 28 дней"] : w.fz ? [2, "1–3 дня, с пробкой для игристого"] : w.sw === 3 || w.c === "р" || (w.c === "б" && !(w.b >= 3)) ? [5, "5–7 дней"] : [3, "3–5 дней"];
  return { deg, air, keep: keep[1], days: keep[0] };
}

// ---------- БЛОК НА СТРАНИЦЕ БУТЫЛКИ ----------
const SCALE = [["b", "Плотность", ["невесомое", "лёгкое", "лёгкое", "среднее", "плотное", "густое"]], ["a", "Кислинка", ["нет", "мягкая", "мягкая", "средняя", "заметная", "острая"]], ["t", "Терпкость", ["нет", "чуть-чуть", "мягкая", "средняя", "сильная", "вяжет"]]];
const bars = (x) => SCALE.filter(([k]) => x[k] !== null && x[k] !== undefined).map(([k, n, w]) => `<div class="wr"><span>${n}</span><div class="track"><div class="fill" style="width:${Math.max(4, x[k] * 20)}%"></div></div><b>${w[Math.round(x[k])]}</b></div>`).join("");
const sweetBar = (w) => (w.sw === null ? "" : `<div class="wr"><span>Сладость</span><div class="track"><div class="fill" style="width:${Math.max(4, w.sw * 33.3)}%"></div></div><b>${w.fz && w.bub ? w.bub[2] : (w.how === "guess" ? "обычно " : "") + SWEET[w.sw]}</b></div>`);
const srcUrl = (s) => (/^https?:/.test(s) ? s : /^(en|ru):/.test(s) ? `https://${s.slice(0, 2)}.wikipedia.org/wiki/${encodeURIComponent(s.slice(3).replace(/ /g, "_"))}` : `https://winefolly.com/grapes/${s}/`);
const srcName = (s) => { // «Википедия: Merlot», чтобы две ссылки рядом не назывались одинаково
  if (/^(en|ru):/.test(s)) return "Википедия: " + s.slice(3).replace(/ \(.*\)$/, "");
  const m = s.match(/winefolly\.com\/(?:wines|grapes)\/([a-z0-9-]+)/); if (m || !/^https?:/.test(s)) return "Wine Folly: " + (m ? m[1] : s).split("-").map(cap).join(" ");
  return new URL(s).hostname.replace(/^www\./, "");
};
const srcLinks = (l) => (l.length ? `<div class="links">${l.slice(0, 4).map((s) => `<a target="_blank" rel="noopener" href="${srcUrl(s)}">${srcName(s)}</a>`).join("")}</div>` : "");
const dishChips = (l, on = "") => `<div class="chips wrap thin">${l.map((d) => `<button class="chip ${on === d ? "on" : ""}" onclick="wineFor('${d}')">${DISH[d].n}</button>`).join("")}</div>`;
const grapeLink = (g, w) => `<button class="lnk" onclick="openGrape('${g}')">${GRAPE[g].n}</button>${w?.pc?.[g] ? ` ${w.pc[g]}%` : ""}`;
const placeName = (w) => { const P = PLACE[w.pl], l = []; if (P && !w.nar) l.push(`<button class="lnk" onclick="openPlace('${w.pl}')">${P.n}</button>`); if (w.reg && (!P || P.n !== w.reg)) l.push(esc(w.reg)); if (w.cty) l.push(w.sure ? w.cty : `похоже, ${w.cty}`); return l.join(", "); };
function wineSay(w) { // реплика Игоря: место важнее сорта
  if (w.fruit && !w.nar) return `Это не из винограда, тут ${w.fruit}. Я не против.`;
  if (w.nar) return PLACE.nar.say;
  if (w.amber) return "Белое, которое делали как красное: сок стоял на кожице. Отсюда цвет и терпкость.";
  if (w.pl && PLACE[w.pl].say) return PLACE[w.pl].say;
  if (w.g.length && GRAPE[w.g[0]].say) return GRAPE[w.g[0]].say;
  return w.fz ? "Пузырьки есть, а из чего они, этикетка молчит." : "Сорт на этикетке не написан, а сочинять я не умею. Сужу по цвету и сахару.";
}
function labelWords(w) { // что значат слова именно на этой бутылке
  const l = [];
  if (w.bub) l.push([cap(w.bub[2]), w.bub[3] + "."]);
  l.push(...w.odd);
  if (w.how === "shop" && w.word) l.push([cap(w.word), w.word === "pickle" ? "не рассол. Магазин спутал «turş», сухое, и «turşu», соленья." : w.sw === 0 ? "магазин так перевёл «turş». Это просто сухое." : w.sw === 1 ? "обычно так переводят «kəmturş», полусухое. Но с этим словом магазины путаются, глянь на саму бутылку." : "кривой перевод магазина. На бутылке «kəmşirin», полусладкое."]);
  for (const [n, , t] of w.terms) if (!(w.bub && n === "Спуманте") && !(n === "Ресерва" && w.cty === "Италия")) l.push([n, t]);
  return l.slice(0, 5);
}
function wineBlock(p, w = wineInfo(p)) {
  if (!w) return "";
  const head = [w.fruit && !w.nar ? "" : w.nar ? "Гранатовое" + (w.g.length ? ", плюс " + w.g.map((g) => grapeLink(g, w)).join(", ") : "") : w.g.length ? (w.g.length > 1 ? "Сорта: " : "Сорт: ") + w.g.map((g) => grapeLink(g, w)).join(", ") + (w.named || w.row ? "" : " (так положено этому вину)") : "", placeName(w)].filter(Boolean);
  const sv = serve(w), words = labelWords(w), d = w.fruit && !w.nar ? ["sweet"] : topDishes(w), sc = bars(w), food = w.row?.food;
  const no = w.c === "к" && w.t >= 3.5 ? "К рыбе не бери: терпкость с рыбьим жиром отдаёт железом." : w.sw === 0 && w.c !== "к" ? "К десерту не бери: рядом со сладким оно покажется кислым." : "";
  return `<h3>Игорь о вине</h3><div class="card wine"><p class="wsay">${esc(wineSay(w))}</p>${head.length ? `<div class="small" style="margin-bottom:8px">${head.join("<br>")}</div>` : ""}
    ${sweetBar(w)}${sc}${w.ar ? `<div class="small" style="margin-top:6px"><span class="muted">Пахнет:</span> ${esc(w.ar)}</div>` : ""}
    ${sc || w.sw !== null ? `<div class="small muted" style="margin-top:6px">${[w.how === "guess" ? "Про сладость на ценнике не написано, но такое вино почти всегда сухое." : w.sw === null ? "Сладость на ценнике не указана, смотри на бутылку." : w.how === "maker" ? "Сладость взял с сайта винодельни." : "", sc && w.scale === "сорт" ? (w.g.length > 1 ? "Шкалы средние по этим сортам." : "Шкалы средние по сорту, у каждой бутылки свой характер.") : ""].filter(Boolean).join(" ")}</div>` : ""}
    ${d.length ? `<div class="small muted" style="margin:12px 0 6px">К чему подойдёт</div>${dishChips(d)}` : ""}${food ? `<div class="small"><span class="muted">Винодельня советует:</span> ${esc(food)}.</div>` : ""}${no ? `<div class="small muted" style="margin-top:4px">${no}</div>` : ""}</div>
    <div class="card small wfacts"><div><span class="muted">Подавать</span><b>${sv.deg} °C</b></div>${sv.air ? `<div><span class="muted">Открыть</span><b>${sv.air.startsWith("Открой") ? "за час" : "за полчаса"}</b></div>` : ""}<div><span class="muted">Открытым живёт</span><b>${sv.keep}</b></div>${w.fz || (w.c && w.c !== "к") ? `<button class="lnk" onclick="coldK='${w.fz ? "fizz" : "wine"}';coldM=COLD[coldK][1];openFreezer()">Охладить и засечь время</button>` : ""}</div>
    ${words.length ? `<div class="card small">${words.map(([n, t]) => `<div style="margin:3px 0"><b>${esc(n)}.</b> ${esc(cap(t))}</div>`).join("")}</div>` : ""}
    ${srcLinks(w.src)}`;
}

// ---------- ЭКРАН «ВИНО» ----------
const STOPS = [10, 12, 15, 20, 25, 30, 40, 50, 70, 100, 150, 200], NOMAX = 200; // ступеньки бюджета; последняя без потолка
let W = { seg: "pick", d: "", c: "", sw: "", max: 30, g: "", pl: "", n: 5, tb: 3, ta: 3, tt: 1, ts: 0, tc: "", all: false, cty: "", q: "" };
const wmax = () => (W.max >= NOMAX ? 1e5 : W.max), COLS = [["", "Любое"], ["к", "Красное"], ["б", "Белое"], ["р", "Розовое"], ["и", "Игристое"]];
const wineTop = () => stack.length && stack[stack.length - 1].view === wineView; // экран вина уже открыт
function openWine(seg) { W = { ...W, seg: seg || "pick", n: 5, q: "" }; openSheet(wineView); }
function wineFor(d) { W = { ...W, seg: "pick", d, c: "", sw: "", g: "", pl: "", cty: "", n: 5, q: "" }; openSheet(wineView); }
function setW(k, v) { W[k] = W[k] === v ? "" : v; W.n = 5; W.q = ""; repaint(); }
const wchips = (k, opts, thin = "thin") => `<div class="chips ${thin}">${opts.map(([v, n]) => `<button class="chip ${W[k] === v ? "on" : ""}" onclick="setW('${k}','${v}')">${n}</button>`).join("")}</div>`;
const wineSub = (w) => [[w.fz ? "игристое" : "", w.c ? COLN[w.c] : "", w.fz && w.bub ? w.bub[2] : w.sw !== null && w.how !== "guess" ? SWEET[w.sw] : ""].filter(Boolean).join(" "), w.nar ? "гранатовое" : w.pl ? PLACE[w.pl].n : w.g.length ? w.g.slice(0, 2).map((g) => GRAPE[g].n).join(", ") : "", w.cty === "Азербайджан" ? "наше" : w.cty && w.sure ? w.cty : ""].filter(Boolean).join(" · ");
const wineRow = (p, w, why) => row(p, `<button class="pill" onclick="toList('${p.id}')">${S.list.some((x) => x.pid === p.id) ? "В списке ✓" : "В список"}</button>`, undefined, `<b>${azn(p.min)}</b> · ${num(p.c, "магазин", "магазина", "магазинов")}<br>${esc(wineSub(w))}${why ? `<br>${why}` : ""}`);
function wineView() {
  const segs = [["pick", "К еде"], ["taste", "По вкусу"], ["grapes", "Сорта"], ["label", "Этикетка"]];
  const body = { pick: pickView, taste: tasteView, grapes: grapesView, label: labelView }[W.seg]();
  return [`<h2>Вино</h2><div class="row wask"><input id="w-q" class="grow" type="search" enterkeyhint="go" placeholder="белое к рыбе до 30" value="${esc(W.q)}" aria-label="Спроси Игоря про вино"><button class="btn" id="w-go">Спросить</button></div>
    <div class="seg">${segs.map(([k, n]) => `<button class="${W.seg === k ? "on" : ""}" onclick="W.seg='${k}';W.n=5;W.q='';repaint()">${n}</button>`).join("")}</div>${body}`, () => {
    const ask = () => { const q = $("w-q").value.trim(); if (q) askWine(q); else $("w-q").focus(); };
    $("w-go").onclick = ask; $("w-q").onkeydown = (e) => { if (e.key === "Enter") ask(); };
    const m = $("w-max"); if (m) { m.oninput = () => { $("w-sum").textContent = sumText(STOPS[+m.value]); }; m.onchange = () => { W.max = STOPS[+m.value]; W.n = 5; repaint(); }; }
    for (const k of ["tb", "ta", "tt", "ts"]) { const el = $("w-" + k); if (el) { el.oninput = () => { $("w-" + k + "-n").textContent = tasteWord(k, +el.value); }; el.onchange = () => { W[k] = +el.value; W.n = 5; repaint(); }; } }
  }];
}
const sumText = (x) => (x >= NOMAX ? "Любая цена" : `до ${azn(x)}`);
const moneyView = () => `<div class="row between" style="margin-top:6px"><span class="muted small">Сколько не жалко</span><b id="w-sum">${sumText(W.max)}</b></div><input type="range" id="w-max" min="0" max="${STOPS.length - 1}" step="1" value="${STOPS.reduce((a, x, i) => (Math.abs(x - W.max) < Math.abs(STOPS[a] - W.max) ? i : a), 0)}" aria-label="Бюджет на бутылку">`;
const more = (l, all) => (all > l.length && l.length >= W.n && W.n < 25 ? `<button class="btn ghost wide" onclick="W.n+=5;repaint()">Ещё варианты</button>` : "");
function pickView() {
  const D = DISH[W.d], [l, all] = pickWines({ ...W, max: wmax() }, W.n), home = W.d ? homeWines(W.d) : [];
  const only = [W.g && ["g", GRAPE[W.g].n], W.pl && ["pl", PLACE[W.pl].n], W.cty && ["cty", W.cty]].filter(Boolean);
  return `<h3>${D ? "На столе" : "Что на столе?"}</h3><div class="chips wrap thin">${(D ? [D] : Object.values(DISH)).map((x) => `<button class="chip ${W.d === x.k ? "on" : ""}" onclick="setW('d','${x.k}')">${x.n}${D ? " ×" : ""}</button>`).join("")}${only.map(([k, n]) => `<button class="chip on" onclick="setW('${k}','${W[k]}')">${n} ×</button>`).join("")}</div>${D ? `<p class="small muted" style="margin:0 0 12px">${esc(D.rule)}</p>` : ""}
    ${wchips("c", COLS)}${W.c === "и" ? "" : wchips("sw", [["", "Любая сладость"], ...SWEET.map((x, i) => [String(i), cap(x)])])}${moneyView()}
    ${home.length ? `<h3 id="w-home">Дома уже стоит</h3>${home.slice(0, 2).map(({ b, w }) => row({ id: "", n: b.n, img: b.img }, `<span class="good small">${bottleMl(b)} мл</span>`, `openBottle('${b.id}')`, `${esc(wineSub(w))}<br>${dishWhy(w, W.d)}`)).join("")}` : ""}
    <h3 id="w-res">${D ? "Мой выбор" : W.g || W.pl || W.c || W.sw || W.cty ? "Вот такое" : "Не знаешь, с чего начать"}</h3>${l.map(({ p, w }) => wineRow(p, w, W.d ? dishWhy(w, W.d) : "")).join("") || `<div class="empty">${ic("wine")}На эти условия ничего достойного. Сдвинь бюджет или убери что-нибудь.</div>`}${more(l, all)}
    <p class="small muted">Советую то, что сейчас стоит в магазинах Баку. От одной винодельни беру одну бутылку, чтобы выбор был честный. Откуда правила: <a class="acc" target="_blank" rel="noopener" href="https://winefolly.com/wine-pairing/wine-and-hummus-9-delicious-wine-and-middle-eastern-pairings/">Wine Folly</a> и <a class="acc" target="_blank" rel="noopener" href="https://en.wikipedia.org/wiki/Wine_and_food_pairing">Википедия</a>.</p>`;
}

// ---------- ПО ВКУСУ ----------
const tasteWord = (k, v) => ({ ts: SWEET, tb: ["как вода", "лёгкое", "лёгкое", "среднее", "плотное", "густое, как сливки"], ta: ["почти нет", "мягкая", "мягкая", "средняя", "бодрая", "острая, как лимон"], tt: ["не вяжет", "чуть-чуть", "мягкая", "средняя", "сильная", "вяжет, как крепкий чай"] })[k][v];
function likeScore(w, t) { // чем ближе цифры, тем лучше; без цифр не угадываю
  if (w.b === null || (w.a === null && w.t === null)) return -99;
  if (w.sw === null || Math.abs(w.sw - t.ts) > 1) return -99;
  return 6 - Math.abs(w.b - t.tb) * 1.1 - (w.a === null ? 1 : Math.abs(w.a - t.ta)) - (w.t === null ? 1 : Math.abs(w.t - t.tt) * 1.1) - Math.abs(w.sw - t.ts) * 1.5 - (w.how === "guess" ? 0.3 : 0);
}
const PRESET = [["Лёгкое и свежее", 1, 5, 0, 0, "б"], ["Мягкое красное", 3, 3, 1, 0, "к"], ["Густое и терпкое", 5, 4, 4, 0, "к"], ["Душистое белое", 3, 2, 0, 1, "б"], ["Сладкое красное", 4, 3, 2, 2, "к"]];
function tasteView() {
  const [l, all] = pickWines({ like: W, c: W.tc, max: wmax() }, W.n), one = ([k, n]) => `<label class="wsl"><span class="row between"><span class="muted">${n}</span><b id="w-${k}-n">${tasteWord(k, W[k])}</b></span><input type="range" id="w-${k}" min="0" max="${k === "ts" ? 3 : 5}" step="1" value="${W[k]}" aria-label="${n}"></label>`;
  return `<div class="chips thin">${PRESET.map(([n, b, a, t, s, c]) => `<button class="chip ${W.tb === b && W.ta === a && W.tt === t && W.ts === s && W.tc === c ? "on" : ""}" onclick="Object.assign(W,{tb:${b},ta:${a},tt:${t},ts:${s},tc:'${c}',n:5});repaint()">${n}</button>`).join("")}</div>
    <div class="card">${[["tb", "Плотность"], ["ta", "Кислинка"], ["tt", "Терпкость"], ["ts", "Сладость"]].map(one).join("")}</div>
    ${wchips("tc", COLS)}${moneyView()}<h3>Похоже на твоё</h3>${l.filter((x) => x.s > 2.5).map(({ p, w }) => wineRow(p, w, `<span class="muted">${bodyText(w)}</span>`)).join("") || `<div class="empty">${ic("wine")}Такого характера на полках нет. Сдвинь ползунок, и поговорим.</div>`}${more(l, all)}
    <p class="small muted">Терпкость: это когда вяжет язык, как от крепкого чая. Цифры средние по сорту с <a class="acc" target="_blank" rel="noopener" href="https://winefolly.com/grapes/">winefolly.com</a>, у каждой бутылки свой характер.</p>`;
}
const bodyText = (w) => [w.b === null ? "" : ["", "лёгкое", "лёгкое", "средней плотности", "плотное", "густое"][Math.max(1, Math.round(w.b))], w.a === null ? "" : w.a >= 4.5 ? "с острой кислинкой" : w.a >= 3.5 ? "с заметной кислинкой" : w.a <= 2 ? "почти без кислинки" : "", w.t ? (w.t <= 1.5 ? "почти не вяжет" : w.t <= 2.5 ? "чуть терпкое" : w.t < 3.5 ? "в меру терпкое" : w.t < 4.5 ? "терпкое" : "очень терпкое") : ""].filter(Boolean).join(", ");

// ---------- СОРТА И МЕСТА ----------
let STOCK = null;
function stock() { // сколько бутылок каждого сорта и места сейчас в продаже
  if (STOCK && STOCK.of === CAT.products) return STOCK;
  let odd = 0; const g = {}, p = {}, c = {}, add = (m, k, x) => { const s = (m[k] ||= { n: 0, min: 1e9 }); s.n++; if (x.v >= 600 && x.v <= 1000 && !fishy(x, wineInfo(x))) s.min = Math.min(s.min, x.min); };
  for (const x of CAT.products) { const w = wineInfo(x); if (!w) continue; w.g.forEach((k) => hasGrape(w, k) && add(g, k, x)); if (w.pl) add(p, base(w.pl), x); if (w.cty && w.sure) add(c, w.cty, x); if (w.how === "shop" && w.sw === 2) odd++; }
  return STOCK = { of: CAT.products, g, p, c, odd };
}
const OURS = ["madrasa", "bayanshira", "khindogni", "shirvanshahi"];
const left = (s) => (s ? `в продаже ${s.n}${s.min < 1e9 ? `, от ${azn(s.min)}` : ""}` : "сейчас нет в продаже");
function grapesView() {
  const st = stock(), item = (g) => `<button class="item" onclick="openGrape('${g.k}')"><span class="wdot${g.c === "к" ? " red" : ""}"></span><div class="grow"><div class="nm">${g.n}</div><div class="muted small">${[bodyText(g), left(st.g[g.k])].filter(Boolean).join(" · ")}</div></div></button>`;
  const list = (f, n) => Object.values(GRAPE).filter((g) => f(g) && !OURS.includes(g.k) && st.g[g.k]).sort((a, b) => st.g[b.k].n - st.g[a.k].n).slice(0, W.all ? 99 : n);
  const pl = Object.values(PLACE).filter((p) => !p.k.endsWith("_w") && p.k !== "nar" && st.p[p.k]).sort((a, b) => st.p[b.k].n - st.p[a.k].n);
  return `<h3>Наши</h3>${OURS.map((k) => item(GRAPE[k])).join("")}<h3>Красные</h3>${list((g) => g.c === "к", 8).map(item).join("")}<h3>Белые</h3>${list((g) => g.c === "б", 8).map(item).join("")}
    ${W.all ? "" : `<button class="btn ghost wide" onclick="W.all=true;repaint()">Показать все сорта</button>`}
    <h3>Знаменитые места</h3><div class="chips wrap thin">${pl.slice(0, W.all ? 99 : 24).map((p) => `<button class="chip" onclick="openPlace('${p.k}')">${p.n}</button>`).join("")}</div>`;
}
const nearGrapes = (g) => (g.b === null || g.t === null ? [] : Object.values(GRAPE).filter((x) => x.k !== g.k && x.c === g.c && x.b !== null && x.t !== null && stock().g[x.k]).map((x) => [x, Math.abs(x.b - g.b) + Math.abs((x.a ?? 3) - (g.a ?? 3)) * 0.7 + Math.abs(x.t - g.t)]).sort((a, b) => a[1] - b[1] || stock().g[b[0].k].n - stock().g[a[0].k].n).slice(0, 4).map(([x]) => x));
function openGrape(k) {
  const g = GRAPE[k]; if (!g) return;
  openSheet(() => {
    const [l] = pickWines({ g: k, max: 1e5, c: "" }, 6), near = nearGrapes(g), as = { ...g, g: [k], tc: "", c: g.c, sw: 0, fz: false, ft: false, amber: false };
    return `<h2>${g.n}</h2><div class="muted">${[g.c === "к" ? "Красный сорт" : "Белый сорт", g.home].filter(Boolean).join(" · ")}</div><div class="card wine" style="margin-top:12px"><p class="wsay">${esc(g.say)}</p>${bars(g)}${g.ar ? `<div class="small" style="margin-top:6px"><span class="muted">Пахнет:</span> ${esc(g.ar)}</div>` : ""}
      ${g.tags.length ? `<div class="small muted" style="margin:12px 0 6px">К чему берут</div>${dishChips(g.tags.slice(0, 5))}` : ""}<div class="small muted">Подавать ${serve(as).deg} °C${serve(as).air ? `. ${serve(as).air}.` : "."}</div></div>
      <h3>В Баку ${left(stock().g[k])}</h3>${l.map(({ p, w }) => wineRow(p, w, "")).join("")}${stock().g[k]?.n > l.length ? `<button class="btn ghost wide" onclick="wineCatalog({gr:'${k}'})">Все в каталоге</button>` : ""}
      ${near.length ? `<h3>Похожие по характеру</h3><div class="chips wrap thin">${near.map((x) => `<button class="chip" onclick="openVersus('${k}','${x.k}')">${x.n}</button>`).join("")}</div><p class="small muted">Нажми, и я их сравню.</p>` : ""}${srcLinks(g.src)}`;
  });
}
const sugared = (g) => ({ ...g, a: g.a > 1 ? g.a - 1 : g.a, t: g.t > 0 ? Math.max(0, g.t - 1) : g.t }); // сахар прячет терпкость и кислинку
function openPlace(k) {
  const b0 = base(k), P = PLACE[k]; if (!P) return;
  openSheet(() => {
    const [l] = pickWines({ pl: b0, max: 1e5, c: "" }, 6), w2 = PLACE[b0 + "_w"], kind = [P.c && COLN[P.c], P.sw !== null && SWEET[P.sw], P.fl === "ft" && "креплёное", P.fl === "fz" && "игристое", P.cty].filter(Boolean).join(" · ");
    const gr = P.g.map((g) => `<button class="lnk" onclick="openGrape('${g}')">${GRAPE[g].n}</button>${P.pc[g] ? ` ${P.pc[g]}%` : ""}`).join(", ");
    const G = P.g.length === 1 ? GRAPE[P.g[0]] : null, sc = bars(P) || (G ? bars(P.sw >= 2 ? sugared(G) : G) : ""), ar = P.ar || (G ? G.ar : ""), tg = P.tags.length ? P.tags : G ? G.tags : [];
    return `<h2>${P.n}</h2><div class="muted">${kind}</div><div class="card wine" style="margin-top:12px"><p class="wsay">${esc(P.say)}</p>${gr ? `<div class="small">${P.g.length > 1 ? "Сорта: " : "Сорт: "}${gr}</div>` : ""}${sc}${ar ? `<div class="small" style="margin-top:6px"><span class="muted">Пахнет:</span> ${esc(ar)}</div>` : ""}${tg.length ? `<div class="small muted" style="margin:12px 0 6px">К чему берут</div>${dishChips(tg.slice(0, 5))}` : ""}</div>
      ${w2 && k === b0 ? `<p class="small muted">Бывает и белое: ${w2.g.map((g) => GRAPE[g].n).join(", ")}.</p>` : ""}<h3>В Баку ${left(stock().p[b0])}</h3>${l.map(({ p, w }) => wineRow(p, w, "")).join("")}${stock().p[b0]?.n > l.length ? `<button class="btn ghost wide" onclick="wineCatalog({pl:'${b0}'})">Все в каталоге</button>` : ""}${srcLinks(P.src)}`;
  });
}
const wthing = (k) => (GRAPE[k] ? { ...GRAPE[k], kind: "g" } : PLACE[k] ? { ...PLACE[k], ...(PLACE[k].b === null && PLACE[k].g.length === 1 ? { ...(({ b, a, t }) => ({ b, a, t }))(PLACE[k].sw >= 2 ? sugared(GRAPE[PLACE[k].g[0]]) : GRAPE[PLACE[k].g[0]]) } : {}), kind: "p" } : null);
const asWine = (x) => ({ ...x, g: x.kind === "g" ? [x.k] : x.g, pl: x.kind === "p" ? x.k : null, sw: x.sw ?? 0, how: "guess", fz: x.fl === "fz", ft: x.fl === "ft", nar: x.k === "nar", known: true, tags: Object.fromEntries(x.tags.map((t) => [t, x.kind === "g" ? "grape" : "place"])) });
function openVersus(a, b, d) { // два сорта или места рядом; d — если спросили, что из них к блюду
  const A = wthing(a), B = wthing(b); if (!A || !B) return;
  openSheet(() => {
    const st = stock(), price = (x) => st[x.kind][x.k]?.min, cmp = SCALE.map(([k, n, w]) => (A[k] === null || B[k] === null ? "" : `<div class="wvs"><b>${w[Math.round(A[k])]}</b><span class="muted small">${n}</span><b>${w[Math.round(B[k])]}</b></div><div class="wvs"><div class="track flip"><div class="fill" style="width:${Math.max(4, A[k] * 20)}%"></div></div><span></span><div class="track"><div class="fill" style="width:${Math.max(4, B[k] * 20)}%"></div></div></div>`)).join("");
    const gap = (k) => (A[k] === null || B[k] === null ? 0 : A[k] - B[k]), more = (x, sign) => { const l = [["b", "плотнее"], ["a", "кислее"], ["t", "терпче"]].filter(([k]) => gap(k) * sign >= 1).map((y) => y[1]); return l.length ? `${x.n} ${l.join(l.length === 2 ? " и " : ", ")}` : ""; };
    const diff = [more(A, 1), more(B, -1)].filter(Boolean), ta = A.tags.filter((x) => !B.tags.includes(x)), tb = B.tags.filter((x) => !A.tags.includes(x)), both = A.tags.filter((x) => B.tags.includes(x));
    const col = (x, t) => `<div><b>${x.n}</b><div class="small muted">${[x.c && (x.kind === "g" ? { к: "красный", б: "белый" }[x.c] : COLN[x.c]), x.home || x.cty].filter(Boolean).join(", ")}</div><div class="small" style="margin-top:6px">${esc(x.ar || "")}</div>${price(x) < 1e9 ? `<div class="small" style="margin-top:6px">от ${azn(price(x))}</div>` : ""}${t.length ? `<div class="small" style="margin-top:6px"><span class="muted">Ещё к нему:</span> ${t.map((k) => DISH[k].n.toLowerCase()).join("; ")}</div>` : ""}<button class="pill" style="margin-top:10px" onclick="${x.kind === "g" ? "openGrape" : "openPlace"}('${x.k}')">Подробнее</button></div>`;
    const sa = d ? dishScore(asWine(A), d) : 0, sb = d ? dishScore(asWine(B), d) : 0, win = d ? `<b>${DISH[d].n}: ${Math.abs(sa - sb) < 0.5 ? "годятся оба" : `бери ${sa > sb ? A.n : B.n}`}.</b> ` : "";
    return `<h2>${A.n} или ${B.n}</h2><div class="card">${win}${diff.length ? `${diff.join(", ")}.` : cmp ? "По характеру почти близнецы. Бери то, что дешевле." : "Точных цифр по вкусу на них нет, так что сравнивай по запаху и цене."}${both.length ? ` Оба годятся: ${both.map((k) => DISH[k].n.toLowerCase()).join("; ")}.` : ""}</div>${cmp ? `<div class="card">${cmp}</div>` : ""}<div class="card two">${col(A, ta)}${col(B, tb)}</div>`;
  });
}
function wineCatalog(f) { F = { ...F0, ...f }; $("q").value = ""; closeAll(); setTimeout(() => showTab("catalog"), 60); }

// ---------- ЭТИКЕТКА ----------
function labelView() {
  const line = ([n, t]) => `<div class="wterm"><b>${n}</b><span>${t}</span></div>`, box = (l) => `<div class="card small">${l.map(line).join("")}</div>`;
  return `<h3>Сладость по-нашему</h3>${box([["Turş, quru", "сухое"], ["Kəmturş", "полусухое"], ["Kəmşirin", "полусладкое"], ["Şirin", "сладкое"], ["Süfrə", "столовое, про сладость молчит"], ["Nar", "гранатовое, не виноград"], ["S/Q", "просто стеклянная бутылка"]])}
    <h3>Как это переводят магазины</h3>${box([["Cork, Cheddar, Cream, Chevron", "это kəmşirin, полусладкое"], ["Red Amber", "у местных тоже kəmşirin"], ["Sour, Pickle", "это turş, просто сухое"], ["Low Dry, Light Dry", "обычно kəmturş, полусухое, но тут путаются, глянь на бутылку"], ["Playful", "это oynaq, игристое"], ["Gross", "это Brut, а не вес"]])}<p class="small muted">Не шучу. Нашёл одни и те же бутылки по штрихкоду в разных магазинах, сравнил подписи, а потом сверил с этикетками на фото.</p>
    <h3>Игристое: не верь слову Dry</h3>${box([["Extra Brut", "до 6 г сахара на литр"], ["Brut", "до 12 г, сухое"], ["Extra Dry", "12–17 г, уже слаще брюта"], ["Dry, Sec", "17–32 г, сладковатое"], ["Demi-Sec", "32–50 г, сладкое"], ["Doux", "больше 50 г, десерт"]])}
    <h3>Слова, которые продают</h3>${box(TERMS.filter(([n]) => !["Гранатовое", "Столовое"].includes(n)).map(([n, , t]) => [n, t]))}
    <h3 id="w-serve">Как подавать</h3>${box([["Игристое, сладкое", "6–10 °C, из холодильника"], ["Лёгкое белое", "7–12 °C"], ["Плотное белое", "10–13 °C"], ["Розовое", "10–12 °C"], ["Лёгкое красное", "12–15 °C"], ["Плотное красное", "15–18 °C, это не «комнатная» у батареи"]])}<p class="small muted">Холод прячет аромат и подчёркивает терпкость. Поэтому красное из холодильника вяжет сильнее.</p>
    <h3 id="w-keep">Сколько живёт открытым</h3>${box([["Игристое", "1–3 дня, с пробкой"], ["Лёгкое белое, розовое", "5–7 дней"], ["Плотное белое, красное", "3–5 дней"], ["Креплёное", "до 28 дней"]])}<p class="small muted">Закрытым и в холодильнике, красное тоже. Поставь в «Мой бар», и я напомню сам.</p>
    ${srcLinks(["en:Wine tasting", "en:Sweetness of wine", "https://winefolly.com/tips/how-long-does-an-open-bottle-of-wine-last/", "ru:Классификация вин"])}`;
}

// ---------- ВОПРОС СЛОВАМИ ----------
const stemRu = (w) => (w.length > 3 ? w.replace(/(?:ами|ями|ого|его|ому|ему|ое|ая|ую|ые|ый|ым|ых|ий|ом|ем|ой|ей|ою|ею|ам|ям|ах|ях|[аеиоуыэюяй])$/, "") : w);
const CTYQ = [["Азербайджан", /азербайдж|местн|наш(е|его|ему|их|и|у) /], ["Грузия", /грузи/], ["Италия", /итали|итальян/], ["Франция", /франц/], ["Испания", /испан/], ["Чили", /чили(йск| )/], ["Аргентина", /аргентин/], ["Португалия", /португал/], ["Германия", /герман|немецк/], ["Новая Зеландия", /зеланд/], ["Австралия", /австрали/], ["Австрия", /австри[ияйе]/], ["США", /америк|калифорн/], ["ЮАР", / юар |африк/], ["Турция", /турец|турци/], ["Молдова", /молдав|молдов/], ["Греция", /гречес|греци/], ["Россия", /российск|росси[ия]|русск/]];
// слова этикетки, как их спрашивают вслух
const TERMQ = [["Крианса", /криан/], ["Гран Ресерва", /гран рес/], ["Ризерва", /ризерв/], ["Ресерва", /ресерв|резерв/], ["Ховен", /ховен|хорхен/], ["Классико", /классико/], ["Супериоре", /супериор/], ["Гран Крю", /гран крю/], ["Премье Крю", /премье крю/], ["Блан де Блан", /блан де блан/], ["Блан де Нуар", /блан де нуар/], ["Миллезим", /миллез|винтаж/], ["Фриццанте", /фриц+ант/], ["Спуманте", /спуманте/], ["Метод классико", /метод/], ["Аппассименто", /ап+ас+им/], ["Поздний сбор", /поздн\S* сбор/], ["Айсвайн", /айсвайн|ледян/], ["Баррик", /бар+ик/], ["Сюр ли", /сюр ли/], ["Старые лозы", /стар\S* лоз/], ["Кюве", /кюве/], ["Квеври", /квеври/], ["Тони", / тони /], ["Руби", / руби /], ["Кошерное", /кошер/], ["Органик", /органи/], ["DOCG", / докг /], ["DOC", / док /], ["Столовое", /столов/]];
const BUBQ = [[1, /экстра брют/], [0, /брют натюр|натюр/], [2, /экстра драй/], [4, /деми ?сек/], [3, /(?<!экстра )брют(?! натюр)/], [5, /(?<!экстра) драй /]];
const EXTRA = [["Танины", /танин|терпк|вяж/, "Они в кожице и косточках винограда, поэтому их много в красном. Вяжут язык, как крепкий чай. Жирное мясо их смягчает."], ["Декантер", /декант|подыш|аэрир|дыш/, "Графин, где вино встречается с воздухом. Плотному терпкому красному помогает, лёгкому белому и игристому ни к чему."], ["Сульфиты", /сульфит/, "Соли серы, вино ими берегут от порчи. Немного их получается и само, при брожении."], ["Букет", /букет/, "Запах вина целиком: и ягода, и бочка, и годы."], ["Cork, Cheddar, Cream", / cork | cheddar | cream | amber | chevron /, "Кривой перевод с нашего. На бутылке стоит «kəmşirin», полусладкое. Пробка, сыр и сливки ни при чём."], ["Хаш", / хаш/, "К хашу сейчас наливают водку и кладут чеснок. Хотя лечебник двенадцатого века советовал к нему как раз вино. Выбирай, чьё похмелье ближе."], ["Глинтвейн", /глинтвейн/, "Бери простое красное, сухое или полусухое, дорогое не переводи. Грей до 70–80 градусов и не кипяти: сбегут и вкус, и градус. Корица, гвоздика, лимонная корка, мёд.", ["к", "0", 15]], ["Кямширин", /кямшир|кемшир|kemsirin| k ?s /, "Полусладкое. В магазинах его переводят как «Cork», «Cheddar» и «Cream», это всё оно."], ["Кямтурш", /кямтур|кемтур|kemturs| k ?t /, "Полусухое. Магазины пишут «Low Dry» или «Light Dry», но иногда ошибаются, так что глянь на этикетку."], ["Турш", / турш| turs | pickle /, "Сухое. «Sour Wine» на ценнике значит то же самое, а не «скисло». Даже «Pink Pickle» не рассол, а сухое розовое."]];
let RUW = null;
function ruWords() { // русские имена сортов и мест без окончаний, длинные раньше коротких
  if (RUW) return RUW; RUW = [];
  const add = (k, n) => { for (const x of n.toLowerCase().replace(/ё/g, "е").replace(/[’'-]/g, " ").split(/[()]/)) { const s = x.trim().split(/\s+/).map(stemRu).join(" "); if (s.length > 2) RUW.push([s, k]); } };
  for (const g of Object.values(GRAPE)) add(g.k, g.n); for (const p of Object.values(PLACE)) if (!p.k.endsWith("_w")) add(p.k, p.n);
  for (const [n, k] of [["каберне", "cab"], ["совиньон", "sauvblanc"], ["шираз", "syrah"], ["баяншира", "bayanshira"], ["матраса", "madrasa"], ["абруццо", "mabruzzo"], ["траминер", "gewurz"], ["шампанское", "champagne"], ["гранатовое", "nar"], ["портвейн", "porto"], ["чинандали", "tsin"], ["кинзмараули", "kindz"], ["киндзмараули", "kindz"], ["ванчкара", "khvan"], ["темпранилья", "tempranillo"], ["агдам", "agdampw"], ["грюнер", "gruner"], ["пино гри", "pinotgris"], ["мускатное", "moscato"]]) if (GRAPE[k] || PLACE[k]) add(k, n);
  return RUW = RUW.sort((a, b) => b[0].length - a[0].length);
}
const COMMON = /^(красн|белое|белог|розов|игрист|сухо|сладк|полус|вино|вина|винц|бутыл|дешев|дорог|хорош|вкусн|к|до|за|или|что|как|чем|на|под|манат|посов|подбе|тако)/;
function ruFind(low) { // [где, что]: сначала точно, потом с опечаткой, в конце одинокое «пино»
  const t = low.trim().split(" ").map(stemRu), raw = low.trim().split(" "), at = [], put = (i, n, k) => { at.push([i, k]); for (let j = i; j < i + n; j++) t[j] = ""; };
  for (const [s, k] of ruWords()) { const w = s.split(" "); for (let i = 0; i + w.length <= t.length; i++) if (w.every((x, j) => x === t[i + j])) put(i, w.length, k); }
  const food = Object.values(DISH).flatMap((x) => x.w);
  for (let n = 3; n > 0; n--) for (let i = 0; i + n <= t.length; i++) {
    const g = t.slice(i, i + n), x = g.join(" "), max = x.length > 8 ? 2 : x.length > 5 ? 1 : 0; if (!max || g.some((y) => !y || !/[а-я]/.test(y)) || raw.slice(i, i + n).some((y) => COMMON.test(y) || food.some((f) => y.startsWith(f)))) continue;
    const hit = ruWords().find(([s]) => s.split(" ").length === n && s[0] === x[0] && dist(x, s, max) <= max); if (hit) put(i, n, hit[1]);
  }
  t.forEach((x, i) => { if (x === "пин") at.push([i, "pinotnoir"]); }); return at;
}
function wineAsk(q) { // что хотел сказать человек
  const low = ` ${String(q).toLowerCase().replace(/ё/g, "е").replace(/ı/g, "i").replace(/ə/g, "e").replace(/ş/g, "s").replace(/[^a-zа-я0-9₼öüğç ]+/gi, " ").replace(/\s+/g, " ")} `, r = { d: "", c: "", sw: "", max: 0, cty: "", things: [], term: null, tab: "" };
  const at = ruFind(low), order = low.trim().split(" ");
  const latin = order.map((w) => ALIAS[w] || w).join(" "), en = /[a-z]{3}/.test(latin) ? wparse(latin) : [];
  for (const [t, k, as] of en) if (t === "g" || (t === "p" && !k.endsWith("_w"))) at.push([latin.split(" ").indexOf(as.split(" ")[0]), k]);
  r.brand = en.some(([t]) => t === "m" || t === "q"); // названа марка, значит ищут бутылку
  at.sort((a, b) => a[0] - b[0]).forEach(([, k]) => { if (!r.things.includes(k)) r.things.push(k); });
  if (/ (красн|qirmizi|red )/.test(low)) r.c = "к"; else if (/ (бел(ое|ого|ому|ым|ом|ые|ень)|white |ag )/.test(low) && !/бел\S* (сыр|мяс|рыб)/.test(low)) r.c = "б"; else if (/ (розов|cehrayi|rose )/.test(low)) r.c = "р"; else if (/ (игрист|шампанск|пузыр|брют|шипуч|oynaq)/.test(low)) r.c = "и";
  if (/полусух|kemturs/.test(low)) r.sw = "1"; else if (/полуслад|kemsirin/.test(low)) r.sw = "2"; else if (/ сух(ое|ого|ому|им|ие|арь)| turs | quru /.test(low)) r.sw = "0"; else if (/ сладк(ое|ого|им|ие|еньк|ую)/.test(low) && !/ к (чему-то |чему то )?сладк/.test(low) && !/сладк\S* плов/.test(low)) r.sw = "3";
  if (/ к (чему то )?сладк\S*(?! плов)/.test(low) && !/сладк\S* плов/.test(low)) r.d = "sweet";
  if (!r.d) { let best = 1e9; for (const x of Object.values(DISH)) for (const k of x.w) { const i = k === "к слад" && /сладк\S* плов/.test(low) ? -1 : low.indexOf(" " + k); if (i >= 0 && i < best) { best = i; r.d = x.k; } } }
  if (r.d === "cheese" && / коз(ь|и)| брынз| фет/.test(low) && !r.c) r.c = "б"; if (r.d === "cheese" && / голуб| рокфор| горгонзол| дорблю| с плесен/.test(low) && !r.sw) r.sw = "3";
  r.cty = CTYQ.find(([, rx]) => rx.test(low))?.[0] || "";
  const m = low.match(/ (?:до|за|максимум|макс|не дороже|дешевле) (\d{1,4})/) || low.match(/ (\d{1,4}) ?(?:₼|ман|azn|мант)/); if (m) r.max = +m[1]; else if (/недорог|дешев|бюджет|попроще/.test(low)) r.max = 15; else if (/подорож| дорог|шикарн|крут/.test(low)) r.max = 100;
  // не бутылка, а вопрос о словах или хранении
  const ask = /что (такое|за|значит|означает)|чем отлич|разниц|почему|зачем|расскаж| про /.test(low), bubs = BUBQ.filter(([, rx]) => rx.test(low)), t = TERMQ.find(([, rx]) => rx.test(low)), ex = EXTRA.find(([, rx]) => rx.test(low)), lat = en.find((h) => h[0] === "t" || h[0] === "b");
  const word = ex ? [ex[0], ex[2], ex[3]] : bubs.length > 1 ? [bubs.map(([i]) => cap(BUB[i][2])).join(" и "), bubs.map(([i]) => `${cap(BUB[i][2])}: ${BUB[i][3]}.`).join(" ")] : bubs.length ? [cap(BUB[bubs[0][0]][2]), cap(BUB[bubs[0][0]][3]) + "."] : t ? TERMS.filter(([n]) => n === t[0]).map(([n, , x]) => [n, x])[0] : lat ? (lat[0] === "t" ? [TERMS[lat[1]][0], TERMS[lat[1]][2]] : [cap(BUB[lat[1]][2]), cap(BUB[lat[1]][3]) + "."]) : null;
  if (word && (ask || (!r.d && !r.max && !r.things.length && !r.sw && (!r.c || r.c === "и")))) r.term = word;
  if (/сколько .{0,30}(живет|хран|стоит откры|можно)|как .{0,12}хран|испорт|открыт\S* (вин|бутыл)|скис/.test(low)) r.tab = "keep"; else if (/температур|градус|охлад|как подава|подавать|холодильник/.test(low)) r.tab = "serve";
  r.what = ask; r.vs = r.things.length > 1; r.gift = / подар/.test(low); r.sort = / сам(ое|ую|ый) дорог/.test(low) ? "exp" : / сам(ое|ую|ый) дешев/.test(low) ? "cheap" : ""; r.any = / (вин(о|а|ишк|чик)|бутыл|посовет|подбер|хорош|вкусн|выпить)/.test(low); return r;
}
const wineTalk = (q) => { const r = wineAsk(q); return !!(r.things.length || r.term || r.tab || r.gift || ((r.d || r.max || r.cty) && r.any) || (r.c && (r.d || r.max || r.cty))); }; // похоже на вопрос про вино
function wineTerm([n, t, go]) { openSheet(() => `<h2>${esc(n)}</h2><div class="card wine" style="margin-top:12px"><p class="wsay">${esc(t)}</p></div>${go ? `<button class="btn wide" onclick="Object.assign(W,{seg:'pick',d:'',c:'${go[0]}',sw:'${go[1]}',max:${go[2]},g:'',pl:'',cty:'',n:5,q:''});openSheet(wineView)">Подобрать до ${azn(go[2])}</button>` : n === "Хаш" && CAT.hash?.length ? `<button class="btn wide" onclick="openHash()">Где хаш</button>` : `<button class="btn ghost wide" onclick="openWine('label')">Все слова с этикетки</button>`}`); }
const wineGo = (id) => setTimeout(() => $(id)?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }), 80); // ответ сразу на глаза
function askWine(q) {
  const r = wineAsk(q), [a, b] = r.things, open = (k) => (GRAPE[k] ? openGrape(k) : openPlace(k)); W.q = q;
  if (r.sort) return wineCatalog({ type: r.c === "и" ? "игристое" : "вино", sort: r.sort, wc: { к: "красное", б: "белое", р: "розовое" }[r.c] || "", sw: r.sw });
  if (r.gift) { G = { ...G, like: "вино", sum: r.max ? Math.min(300, Math.max(20, r.max)) : G.sum }; return openGift(); }
  const found = () => { const m = queryMatcher(q), l = CAT.products.filter((p) => wineInfo(p) && m(p)).sort((x, y) => y.c - x.c).slice(0, 12); if (l.length) openSheet(() => `<h2>Нашёл такие бутылки</h2>${l.map((p) => wineRow(p, wineInfo(p), "")).join("")}`); return l.length; };
  if (r.brand && !r.d && found()) return;
  if (r.vs && a && b) return openVersus(a, b, r.d);
  if (r.term) return wineTerm(r.term);
  if (r.tab && !r.d) { W = { ...W, seg: "label", q }; wineTop() ? repaint() : openSheet(wineView); return wineGo("w-" + r.tab); }
  if (a && (r.what || (!r.d && !r.max && !r.sw && !r.c && !r.cty))) return open(a);
  if (r.d || r.c || r.sw || r.max || r.cty || a) {
    W = { ...W, seg: "pick", d: r.d, c: r.c, sw: r.c === "и" ? "" : r.sw, max: r.max ? Math.min(NOMAX, Math.max(10, r.max)) : W.max, g: a && GRAPE[a] ? a : "", pl: a && !GRAPE[a] ? a : "", cty: r.cty, n: 5, q };
    wineTop() ? repaint() : openSheet(wineView); wineGo(homeWines(r.d || "solo").length && r.d ? "w-home" : "w-res");
    return toast("Понял: " + [[r.cty && r.cty, r.c && { к: "красное", б: "белое", р: "розовое", и: "игристое" }[r.c], W.sw && SWEET[+W.sw], a && (GRAPE[a] || PLACE[a]).n].filter(Boolean).join(" "), r.d && DISH[r.d].n.toLowerCase(), r.max && `до ${azn(W.max)}`].filter(Boolean).join(", "));
  }
  if (found()) return;
  if (r.any) { W = { ...W, seg: "pick", d: "", c: "", sw: "", g: "", pl: "", cty: "", n: 5, q }; wineTop() ? repaint() : openSheet(wineView); return toast("Скажи ещё, к чему, и выберу точнее"); }
  toast("Не понял. Скажи проще: белое к рыбе до 30");
}

// ---------- ДЛЯ КАТАЛОГА, БАРА И РАЗГОВОРА ----------
const LOCALSW = ["turs quru", "kemturs", "kemsirin", "sirin"];
function wineWords(p) { // чтобы поиск понимал «рислинг», «грузинское» и «полусухое», даже если на ценнике этого нет
  const w = wineInfo(p); if (!w) return "";
  return [w.sw !== null && `${SWEET[w.sw]} ${LOCALSW[w.sw]}`, w.c && !p.wc && COLN[w.c], ...w.g.filter((g) => hasGrape(w, g)).map((g) => GRAPE[g].n), w.pl && PLACE[w.pl].n, w.reg, w.cty, w.cty && (LANDS[w.cty] || "").split(";").pop(), w.nar && "гранатовое", w.ft && "крепленое", w.amber && "янтарное"].filter(Boolean).join(" ");
}
const wineMatch = (p) => { const w = wineInfo(p); return !!w && (!F.sw || w.sw === +F.sw) && (!F.gr || hasGrape(w, F.gr)) && (!F.pl || base(w.pl) === F.pl) && (!F.ct || w.cty === F.ct); };
function wineFilters(ch) {
  const st = stock(), top = (m, n) => Object.keys(m).sort((a, b) => m[b].n - m[a].n).slice(0, n), gr = [...new Set([...top(st.g, 14), ...OURS.filter((k) => st.g[k])])]; if (F.gr && !gr.includes(F.gr)) gr.unshift(F.gr);
  return `<h3>Сладость</h3>${ch("sw", [["", "Любая"], ...SWEET.map((x, i) => [String(i), cap(x)])])}<h3>Сорт</h3>${ch("gr", [["", "Любой"], ...gr.map((k) => [k, GRAPE[k].n + (k === "glera" ? " (просекко)" : "")])])}<h3>Страна вина</h3>${ch("ct", [["", "Любая"], ...top(st.c, 10).map((c) => [c, c])])}`;
}
function wineCheaper(p) { // похожее вино: место или сорт, а если их нет, то характер; цвет и сладость те же
  const w = wineInfo(p), out = []; if (!w || !p.v || w.fruit) return [];
  for (const x of CAT.products) {
    if (x.id === p.id || (p.g && x.g === p.g) || !x.img || x.c < 3 || !x.v || Math.abs(x.v - p.v) > p.v * 0.07 || x.min > p.min * 0.88) continue;
    const y = wineInfo(x); if (!y || y.fz !== w.fz || y.c !== w.c || y.ft !== w.ft || y.nar !== w.nar || y.amber !== w.amber || y.fruit || (w.sw !== null && y.sw !== w.sw)) continue;
    const both = SCALE.filter(([k]) => w[k] !== null && y[k] !== null), far = both.reduce((a, [k]) => a + Math.abs(w[k] - y[k]), 0), gr = w.g.find((g) => hasGrape(w, g) && hasGrape(y, g)); let s, why;
    if (w.pl && y.pl === w.pl) { s = 4 - far * 0.3; why = `тоже ${PLACE[w.pl].n}`; } else if (gr) { s = 3 - far * 0.3; why = `тоже ${GRAPE[gr].n}`; }
    else if (both.length === 3 && far <= 1.5) { s = 1.6 - far * 0.4; why = "похожий характер"; } else if (!w.known && !y.known && w.cty === y.cty && w.sw !== null) { s = 0.8; why = "тот же цвет и сладость"; } else continue;
    out.push({ x, why, s: s + Math.log10(x.c) * 0.6 + (p.min - x.min) / p.min * 0.6 });
  }
  const mk = new Set(); return out.sort((a, b) => b.s - a.s).filter(({ x }) => { const m = maker(x); return !mk.has(m) && mk.add(m); }).slice(0, 3);
}
const wineCheaperHtml = (p) => { const l = wineCheaper(p); return l.length ? `<h3>Похожее дешевле</h3>${l.map(({ x, why }) => row(x, "", undefined, `<span class="good">на ${azn(p.min - x.min)} дешевле</span> · ${azn(x.min)}<br>${esc(why)} · ${num(x.c, "магазин", "магазина", "магазинов")}`)).join("")}<p class="small muted">Цвет, сладость и объём те же. Но вино у каждого своё, близнецов не обещаю.</p>` : ""; };
function wineBar(b) { // открытая бутылка: сколько ей осталось и к чему допить
  const w = wineInfo(BY.get(b.pid) || b); if (!w) return ""; const sv = serve(w), end = b.op ? b.op + sv.days * 864e5 : 0, d = topDishes(w, 3);
  return `<div class="card small" style="margin-top:12px">${end ? (end > Date.now() ? `Допей до ${dayOf(end)}: открытым такое живёт ${sv.keep}.` : `<span class="bad">Открыта слишком давно.</span> Понюхай: пахнет уксусом, значит, в соус.`) : `Подавать ${sv.deg} °C. Открытым проживёт ${sv.keep}.`}${d.length ? `<div class="muted" style="margin:10px 0 6px">К чему подойдёт</div>${dishChips(d)}` : ""}</div>`;
}
function wineFacts() { // только когда всё уже посчитано, чтобы разговор не тормозил
  const st = STOCK; if (!st || st.of !== CAT.products) return []; const L = [], our = OURS.filter((k) => st.g[k]), bar = S.bar.filter((b) => b.level !== "empty").map((b) => [b, wineInfo(BY.get(b.pid) || b)]).filter(([, w]) => w?.known);
  if (our.length) { const k = pickOf(our), g = st.g[k]; L.push(`${GRAPE[k].n} это наш сорт. В магазинах ${num(g.n, "вино", "вина", "вин")} из него${g.min < 1e9 ? `, от ${azn(g.min)}` : ""}. Попробуй, пока туристы не распробовали.`); }
  if (bar.length) { const [b, w] = pickOf(bar), d = topDishes(w, 1)[0]; if (d) L.push(`«${b.n}» из твоего бара просится к столу. Ему бы ${{ lamb: "кебаб", steak: "стейк", plov: "плов", dolma: "долму", bird: "курицу", fish: "рыбу", green: "кутабы", salad: "закуски", pasta: "пасту", cheese: "сыр", spicy: "что-нибудь острое", sweet: "десерт", choco: "шоколад", solo: "просто бокал" }[d]}.`); }
  if (st.odd) L.push(`Нашёл ${num(st.odd, "бутылку", "бутылки", "бутылок")}, где магазин перевёл сладость как попало. «Cork Wine», «Cheddar». Это просто полусладкое, пробка и сыр ни при чём.`);
  return L;
}
let warmN = 0;
function wineWarm() { // разбираю бутылки заранее, понемногу, пока телефон отдыхает
  const me = ++warmN, l = CAT.products.filter((p) => p.t === "вино" || p.t === "игристое"), idle = window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 3000 }) : (f) => setTimeout(() => f({ timeRemaining: () => 0 }), 40); let i = 0;
  const step = (d) => { if (me !== warmN) return; do { for (const p of l.slice(i, i + 25)) wineInfo(p); i += 25; } while (i < l.length && d.timeRemaining() > 5); if (i < l.length) idle(step); else idle(() => { if (me === warmN) { stock(); if (WINES().length) fishy(l[0], wineInfo(l[0]) || { pl: null }); } }); };
  setTimeout(() => idle(step), 1200);
}
