// Everyday English, short enough to fall into a rhythm. A race is stored as a seed, and the seed only means the same
// race while this list stays the same: to change it, add a new list and bump WORDS_VERSION, never edit this one.
export const WORDS_VERSION = 1;

export const WORDS = `
the be to of and in that have it for not on with he as you do at this but his by from they we say her she or an will my
one all would there their what so up out if about who get which go me when make can like time no just him know take
people into year your good some could them see other than then now look only come its over think also back after use two
how our work first well way even new want because any these give day most us great man world life hand part child eye
woman place week case point home water room mother area money story fact month lot right study book word side kind head
house friend father power hour game line end among ever last long much own such here thing tell very through still find
more many those down should call before must big group begin seem help talk turn start might show hear play run move live
believe hold bring happen write provide sit stand lose pay meet include continue set learn change lead watch follow stop
create speak read allow add spend grow open walk win offer remember love consider appear buy wait serve send expect
build stay fall cut reach raise pass sell require report decide pull break thank receive agree support hit produce eat
cover catch draw choose cause listen wonder kick jump climb laugh sing dance sleep wake drive ride fly swim throw push
carry drop pick shake touch smile cry shout whisper knock wash cook bake paint print plant water light dark night morning
evening summer winter spring autumn north south east west left near far high low deep wide thin thick heavy quick slow
fast early late young old warm cold hot cool dry wet clean dirty soft hard loud quiet bright empty full rich poor cheap
free busy ready sure true false simple easy strong weak brave calm proud kind fair sharp smooth rough sweet bitter fresh
round flat square straight single double whole half extra final next past future recent sudden common strange normal local
public private human social wild tiny huge giant little small large short tall able alone alive awake aware afraid angry
happy lucky funny lazy crazy hungry thirsty tired bored glad honest clever wise silly gentle polite modern ancient
apple bread butter cheese chicken coffee cookie dinner egg fish flour fruit garlic honey juice lemon lunch meat milk
onion orange pasta pepper pizza potato rice salad salt sauce soup sugar table tea tomato bottle bowl cup fork glass knife
plate spoon kitchen garden window door floor wall roof chair couch lamp clock mirror carpet blanket pillow shelf drawer
box bag basket bucket ladder hammer nail rope string paper pencil pen marker letter stamp card note page chapter title
poem song music guitar piano drum violin radio movie camera photo picture color blue green yellow purple black white
brown gray silver gold metal wood stone brick sand dust mud grass leaf tree branch root seed flower rose forest jungle
desert island beach ocean river lake pond stream valley hill mountain cliff cave sky cloud rain snow storm thunder wind
sun moon star planet rocket space engine wheel bicycle train plane ship boat truck bus taxi road street bridge tunnel
corner market store shop bank office school college library museum theater station airport hotel village town city country
border map travel trip ticket pocket wallet key coin price number count total zero seven eight nine ten hundred thousand
animal bear bird cat cow dog duck eagle fox frog goat horse lion monkey mouse owl pig rabbit shark sheep snake spider
tiger turtle whale wolf arm back body bone brain ear face finger foot hair heart knee leg lip mouth neck nose shoulder
skin stomach thumb toe tooth voice shirt shoe sock coat jacket hat glove button zipper ring watch dress suit
doctor nurse teacher student farmer pilot sailor baker driver singer actor artist writer player leader winner captain
judge guard king queen prince hero giant ghost dragon magic secret puzzle riddle joke trick prize party holiday gift
balloon candle cake candy circle corner edge middle center top bottom front inside outside above below under between
around across along behind against toward without within during while until since again always never often once twice soon
later today tonight tomorrow yesterday maybe perhaps really almost quite rather enough too less least both each every
either neither another same different several few none nothing something anything everything someone anyone nobody where
why whether although though however instead together apart away forward idea plan reason result answer question problem
chance choice dream effort energy event example experience feeling field figure fire force form goal habit hope image
interest issue job joy lesson level limit list luck matter memory message method mind minute moment mood movement name
nature need news noise object order pain pair path pattern peace period person piece pleasure practice pressure process
progress promise purpose race range rate record relief rest risk role rule score second sense shape shadow sight sign
signal size skill sound source speed sport stage state step style subject success surprise system target task taste team
test theory thought threat title tone tool trade truth type unit value version victory view visit voice wave weather
weight wish wonder youth
`.trim().split(/\s+/).filter((word, i, all) => all.indexOf(word) === i);
