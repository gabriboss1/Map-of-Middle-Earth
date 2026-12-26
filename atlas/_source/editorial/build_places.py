"""Rebuild places.json with Python 3, openpyxl, and the two project source files.

Run with optional positional arguments for the JS and XLSX paths. The original
pins use [y,x] from a SW origin. Editorial coordinates also use this convention.
This script reads JS literals as data only, never executing the source.
Locations are an editorial approximation on middle-earth-map-3.png, especially
for local sites in towns, rivers, broad regions, and prehistoric geography.
Scope follows the user’s place index and map and the journeys in The Hobbit and
The Lord of the Rings. For names and relative locations, spot checks include:
https://www.glyphweb.com/arda/m/mountainsofmoria.php
https://www.glyphweb.com/arda/g/greatgates.php
https://www.glyphweb.com/arda/e/eastanorien.php
https://tolkiengateway.net/wiki/Dol_Baran
https://tolkiengateway.net/wiki/Old_Grange
https://tolkiengateway.net/wiki/Great_Hall_of_Feasts
https://tolkiengateway.net/wiki/Henneth_Ann%C3%BBn
Data rows use code, y, x, workbook row IDs, title/aliases, description and
optional date. BASE rows begin with an ordinal in the old search index.
Regenerate only with the original input files. BASE depends on their order.
"""
import ast, json, re, sys, unicodedata
from pathlib import Path
from collections import Counter
import openpyxl

src = Path('project_sources')
js = Path(sys.argv[1] if len(sys.argv)>1 else src/'03-script.js').read_text(encoding='utf-8')
def decode(text):
    return ast.literal_eval(re.sub(r'([,{]\s*)(\w+)\s*:', r'\1"\2":',text.strip().rstrip(';')))
layers = decode(js.split('const mapData = ')[1].split('const searchData = ')[0])
pins = decode(js.split('const searchData = ')[1].split('const layers = ')[0])
xlsx = openpyxl.load_workbook(sys.argv[2] if len(sys.argv)>2 else src/'02-LOTR-Places.xlsx',read_only=True)
sheet = {i:r[2].strip() for i,r in enumerate(xlsx.active.values,1) if r[2] and str(r[2]).strip()}
def norm(s):
    return ''.join(ch for ch in unicodedata.normalize("NFD",s.casefold()) if ch.isalnum())
def unique(items,blocked=()):
    seen=set(map(norm,blocked))
    out=[]
    for item in items:
        if item and norm(item) not in seen:
            out.append(item)
            seen.add(norm(item))
    return out

# Correct a swapped pair of pins in the Deaths layer by matching by name.
# The same site can belong to several groups, e.g. Bree.
for section in ['quests','places','events']:
    for subset in layers[section]:
        for row in subset['pins']:
            title = row['popup']['title']
            old = next((p for p in pins if norm(p['popup']['title'])==norm(title) or
                        title=='Tom Bombadil' and p['popup']['title'].startswith(title)),None)
            if not old:
                old=row
                pins.append(row)
            old.setdefault(section,[]).append(subset['category'])
            if not old['popup'].get('date'):
                old['popup']['date']=row['popup'].get('date','')

codes = dict(s='Settlement',l='Landmark',f='Fortress',r='Region',m='Mountain',w='Water',
             t='Forest',p='Road',b='Battle',d='Death',e='Encounter')
groups = dict(H='Humans',B='Hobbits',E='Elves',D='Dwarves',X='Evil',G='Geography',
              F='Battles',L='Deaths',C='Encounters')
places=[]
used=set()
def add(code, name, yx, desc, refs='', original=None, date=''):
    keys = [int(i) for i in refs.split(',') if i]
    names = name.split('/')
    core=names.pop(0)
    old=original or {}
    if not yx and original:
        yx = old['coords']
    if not desc:
        desc=old['popup']['description']
    if not date:
        date=old.get('popup',{}).get('date','').strip('[]')
    date=re.sub(r'([A-Za-z]+) (\d+(?:-\d+)?),',r'\2 \1,',date).replace('-','–')
    date=re.sub(r'^(.+), (T\.A\. \d+)$',r'\2 · \1', date)
    date=date.replace('Late T.A. 2941','T.A. 2941 · Late year')
    synonyms=unique(names,[core])
    tags=unique(old.get('searchTerms',[])+[sheet[i] for i in keys]+[old.get('popup',{}).get('title','')],[core,*synonyms])
    p=dict(name=core,aliases=synonyms,coords=yx,description=desc,kind=codes[code[1]],group=groups[code[0]],quests=old.get('quests',[]),date=date)
    if tags:
        p['keywords']=tags
    if len(old.get('places',[]))>1:
        p['groups']=old['places']
    if yx is None:
        p['offMap']=True
    elif not original or old['coords']!=yx:
        p['approx']=True
    if keys:
        p['rows']=keys
        used.update(keys)
    places.append(p)

# Keyed to the search array, with missing marker-layer entries at its end.
# Override only inaccurate names, positions, dates, and descriptions.
BASE="""1 Bs 557 262 35 Hobbiton|In this Westfarthing village a mill and a bridge stood beside the Water. The green door of Bag End looked down on them from the Hill.
2 Hs 553 333 19,49 Bree|Men and Hobbits lived side by side in this market village at the meeting of the East Road and the Greenway.
3 Ce - - - Stone Trolls/Tom, Bert and William|Gandalf kept the trolls arguing about how to cook their captives. The rising sun turned all three to stone.|May, T.A. 2941
4 Es 565 494 13,153 Rivendell/Imladris/Wild Valley/Riven Dell|Elrond founded this hidden refuge during the war in Eregion. Here the Council of Elrond decided the fate of the One Ring.
5 Xs - - - Goblin-town/Goblin Gate|The Great Goblin ruled a warren of tunnels below the High Pass. Far beneath them, Gollum lived on an island in a still, dark lake.
6 Ce - - - Bilbo finds the Ring/Riddles in the Dark|Bilbo found a ring on the floor of a tunnel beneath the Misty Mountains before meeting Gollum on the shore of his dark lake.|Summer, T.A. 2941
7 Xm - - - Mount Gram|Golfimbul led the Orcs of Mount Gram into the Northfarthing, where Bandobras Took defeated them. The mountain’s precise location is unknown.
8 Hl - - - Beorn’s Hall/Beorn’s House|Beorn sheltered Thorin’s company in his timber hall and lent them ponies for the journey to Mirkwood.
9 Ce - - - Giant Spiders/Spiders of Mirkwood|Bilbo used the Ring and his newly named sword, Sting, to free the Dwarves from the webs of the spiders of Mirkwood.|Summer, T.A. 2941
10 El - - - Elvenking’s Hall/Thranduil’s Halls/Woodland Halls|Thranduil’s halls extended deep into a wooded hill. Bilbo slipped through the gates unseen and found a way out along the Forest River.
11 Hs - - 68 Esgaroth/Lake-town|Wooden piers carried the houses of Lake-town above the Long Lake. The townspeople traded with the Wood-elves along the Forest River.
12 Ld - - - Smaug/Death of Smaug|Bard’s last arrow struck the bare patch on the dragon’s breast. Smaug fell into the burning town below him.|Autumn, T.A. 2941
13 Hs - - 54 Dale|Smaug destroyed the old town at the foot of the Lonely Mountain. Bard rebuilt it with his share of the treasure and became king.
14 Ds - - 53,97,137 Erebor/Lonely Mountain/The Mountain/Kingdom under the Mountain|Thráin I founded a new home here after the Dwarves fled Moria. Generations later, Thorin Oakenshield returned to reclaim the mountain from Smaug.
15 Ld - - - Thorin, Fíli and Kíli|Fíli and Kíli fell defending their uncle at Erebor. Thorin lived long enough to make peace with Bilbo.|Late T.A. 2941
16 Fb - - - Battle of Five Armies/Battle of the Five Armies|Goblins and Wargs attacked the Lonely Mountain. The arrival of the Eagles and Beorn helped turn the battle in favour of the Dwarves, Elves and Men.|Late T.A. 2941
17 Xf 451 597 156 Dol Guldur/Hill of Sorcery/Amon Lanc|The White Council drove the Necromancer from this hilltop fortress. He had already prepared a refuge in Mordor.
18 Ds 473 491 138,172,173,188 Moria/Khazad-dûm/Dwarrowdelf/Mines of Moria/Black Pit/Hadhodrond|Durin’s people excavated a city beneath three peaks of the Misty Mountains. They mined mithril here until they woke a Balrog far below the halls.
19 Ld - - - Gandalf the Grey/Death of Gandalf|Gandalf pursued the Balrog up the Endless Stair. Both fell in the struggle on the summit of Celebdil, but Gandalf was sent back.
20 Fb - - - Battle of Bywater|Merry and Pippin rallied the hobbits of Bywater and trapped the ruffians between barricades on the village road.
21 Ce - - - Old Man Willow|A willow beside the Withywindle lulled the hobbits to sleep. Tom Bombadil sang to the tree until it released its prisoners.
22 Ce - - - Tom Bombadil’s House/House of Tom Bombadil|Tom Bombadil and Goldberry gave the hobbits shelter for two nights. Here Frodo saw Tom put on the One Ring and remain visible.
23 Ce - - - Barrow-wights|A wight trapped the four hobbits in a tomb. Frodo remembered a rhyme that brought Tom Bombadil to their rescue.
24 Hm 575 386 8 Weathertop/Amon Sûl/Hill of Wind|A ruined watchtower crowns the southern end of the Weather Hills. The Witch-king wounded Frodo here with a Morgul-knife.
25 Et 450 531 134,191 Lothlórien/Lórien/Golden Wood/Laurelindórenan|Galadriel and Celeborn guarded a forest of golden mallorn trees between the Silverlode and the Great River.
26 Xf - - 163 Isengard/Angrenost/Ring of Isengard|A ring of stone enclosed a green valley around Orthanc. Saruman cut down its trees and dug furnaces and pits to supply his army.
27 Fb - - - Battle of Isengard|The Ents broke the ring of Isengard and flooded Saruman’s workshops. Only the tower of Orthanc withstood their attack.|2–3 March, T.A. 3019
28 Hf - - 235 Helm’s Deep|A steep gorge cut into the northern White Mountains sheltered the people of the Westfold. The Hornburg guarded its entrance.
29 Fb - - - Battle of the Hornburg/Battle of Helm’s Deep|The defenders held the Hornburg through the night. At dawn Gandalf and Erkenbrand arrived with reinforcements from the Westfold.
30 Hs 289 505 166 Edoras|The kings of the Mark ruled from this hill above the Snowbourn. The golden roof of Meduseld could be seen from far out on the plain.
31 Hp - - 298 Paths of the Dead
32 Ld - - - Boromir/Death of Boromir|Boromir sounded his horn beneath Amon Hen as he tried to save Merry and Pippin. Aragorn reached him in time to hear his last words.
33 Hs 228 653 57,146,148,150,232 Minas Tirith/Minas Anor/White City/Tower of Guard/Mundburg/Tower of the Setting Sun|Seven walls rise against Mount Mindolluin. Originally Minas Anor, the western watchtower of Gondor became the seat of its kings and later its Stewards.
34 Fb - - - Battle of the Pelennor Fields/Battle of Pelennor Fields|The Riders of Rohan broke the siege lines before Minas Tirith. Éowyn and Merry brought down the Witch-king, and Aragorn arrived by river.
35 Hs 231 661 144 Osgiliath/Citadel of the Stars|The first capital of Gondor spanned both banks of the Anduin. Control of its bridges and crossings became crucial to the defence of Minas Tirith.
36 Xf - - 145,147,149,216,261,275 Minas Morgul/Minas Ithil/Tower of Sorcery/Tower of the Rising Moon/Tower of the Moon/Dead City|The Nazgûl captured Gondor’s eastern watchtower in T.A. 2002. From here the Witch-king led his army towards Minas Tirith.
37 Ce - - - Shelob/Shelob’s attack|Gollum led Frodo and Sam into Shelob’s tunnels. Beyond the darkness she struck Frodo, and Sam drove her back with Sting and the Phial of Galadriel.|12–13 March, T.A. 3019
38 Xf 297 692 158,258,259 Black Gate/Morannon/Gates of Mordor/Black Gate of Mordor|An iron gate barred the pass where the Mountains of Shadow meet the Ash Mountains. From the two flanking towers the guards could watch the plain of Dagorlad.
39 Xm 254 723 83 Mount Doom/Orodruin/Amon Amarth/Mountain of Fire|Inside this volcano Sauron forged the One Ring. The Ring returned to the fire when Gollum fell from the brink of the Crack of Doom.
40 Xf 261 751 74,227,330 Barad-dûr/Dark Tower/Lugbúrz/Great Tower|Sauron bound the foundations of his fortress to the One Ring. The Last Alliance brought down its walls, but only the destruction of the Ring ended the tower for good.
41 Es 556 179 40 Grey Havens/Mithlond/Gray Havens|Círdan’s shipwrights built vessels here for the voyage into the West. Frodo and Bilbo sailed with the Keepers of the Three Rings.
42 Ce - - - Merry and Pippin meet Treebeard|In Fangorn two escaping hobbits met the oldest of the Ents. Treebeard carried them to his home at Wellinghall.
43 Br - - 21 The Shire/Shire/Sûza|Hobbits led by Marcho and Blanco settled the country west of the Brandywine. They divided it into four Farthings and measured the years from their arrival.
44 Gw 535 305 27,31,70 Brandywine River/Baranduin/Brandywine/The River|The river flows south from Lake Evendim past the Shire. Both a bridge and a ferry gave the hobbits ways across to Buckland.
45 Gw - - 3,80 Anduin/Great River/Anduin River/River Anduin|From the meeting of the Greylin and Langwell the Great River winds south past Lórien and the Argonath to the delta of Gondor.
46 Hr 337 542 58,167,233 Rohan/Riddermark/The Mark/Kingdom of the Riders|The horsemen of Eorl settled these grasslands after coming to the aid of Gondor. The Riddermark stretched from the Isen to the Great River.
47 Er 493 465 79,180 Eregion/Hollin|Outside the western gate of Moria the Elven smiths of Eregion traded with the Dwarves. Here Celebrimbor made the Three Rings.
48 Gr 511 345 6 Eriador|The Blue Mountains and the Misty Mountains frame this broad region. The old roads of Arnor run through the Shire and Bree to Rivendell.
49 Hr 195 569 23,157 Gondor/South-kingdom/Land of Stone|Isildur and Anárion established the southern kingdom of the Dúnedain around the lower Anduin. Its cities guarded the crossings into Ithilien.
50 Gm 511 506 5 Misty Mountains/Hithaeglir/Mountains of Mist|A long spine of peaks separates Eriador from Wilderland. Thorin’s company tried the High Pass, while the Fellowship attempted the Redhorn Pass farther south.
51 Gt - - 67 Old Forest|East of Buckland the paths seemed to shift beneath the hobbits’ feet, turning them towards the deep valley of the Withywindle.
52 Hl 567 439 131 Last Bridge/Bridge of Mitheithel|A stone bridge carried the East Road over the Hoarwell. Strider found a green beryl on it, a sign that the crossing was safe.
53 El 560 486 128 Ford of Bruinen/Ford of Rivendell/Ford of Loudwater|Glorfindel’s horse carried Frodo across the ford just before a flood swept the pursuing Black Riders away.
54 Gw - - 10 Bruinen/Loudwater/River Bruinen|The Loudwater runs out of the mountains past Rivendell. Elrond could call up a sudden flood to defend the valley.
55 El 447 534 - Mirror of Galadriel|In a silver basin beside a stream Sam saw the Shire in danger, and Frodo saw an Eye searching for him.
56 Gw 310 376 182 Isen/Angren/River Isen|From its source above Isengard the river flows through the Gap of Rohan and west to the Great Sea.
57 Gt - - 208,225 Fangorn Forest/Entwood/Fangorn|The Ents tended this surviving fragment of the ancient forests. Saruman’s woodcutters threatened its western edge.
58 Gm 265 480 165 White Mountains/Ered Nimrais|The high divide between Rohan and Gondor forced travellers to follow the long roads around its ends or brave the Paths of the Dead.
59 Ce 565 494 - The reforging of Narsil/Andúril/Flame of the West/Narsil|In Rivendell the smiths reforged the shards of Narsil for Aragorn. He carried the sword south under its new name, Andúril.|December, T.A. 3018
60 Hr 235 488 294,306 Blackroot Vale/Morthond Vale|The Blackroot runs down from the southern mouth of the Paths of the Dead past the Hill of Erech.
61 Gm 301 603 211 Amon Hen/Hill of Seeing/Hill of the Eye
62 Hr 607 297 18,22 Arnor/North-kingdom|Elendil ruled the North-kingdom from Annúminas. Its division into Arthedain, Cardolan and Rhudaur left it vulnerable to Angmar.
63 Ce - - - Council of Elrond|Representatives of the free peoples met in Rivendell. Frodo volunteered to carry the One Ring to Mordor.|25 October, T.A. 3018
64 Xr - - 73,152,217 Mordor/Land of Mordor/Black Land/Land of Shadow|Sauron chose this land behind two great mountain ranges as his stronghold. Beyond the scorched north, farms around Lake Núrnen fed his armies.
65 Xr 228 750 215,336 Gorgoroth/Plateau of Gorgoroth|The broad, barren plateau between Mount Doom and the Mountains of Shadow formed the last stage of Frodo and Sam’s journey.
66 Er 585 80 - Lindon|A remnant of Beleriand survived west of the Blue Mountains. From here Gil-galad marched east with Elendil in the Last Alliance.
67 Ce 379 482 - Entmoot/Council of Ents|The Ents gathered in Derndingle to hear Treebeard’s news and decided to march on Isengard.|30 February–2 March, T.A. 3019
68 Br - - 15,46,52 Buckland/Eastmarch|The Brandybucks settled this narrow strip between the Brandywine and the Old Forest. A living hedge guarded their eastern boundary.
69 Bl 561 289 28,32 Brandywine Bridge/Bridge of Stonebows/Stonebows|The East Road crossed the river on this ancient stone bridge. The returning hobbits found the crossing barred by a new gate.
70 Bl 546 288 - Bamfurlong/Farmer Maggot’s Farm|The Maggots grew mushrooms on this farm in the Marish. Farmer Maggot drove Frodo, Sam and Pippin towards Bucklebury Ferry in his wagon.
71 Gw 324 603 198 Sarn Gebir|Rapids and arrows from the eastern shore forced the Fellowship to land and carry their boats past the worst of the rocks.
72 Gw 296 611 199 Falls of Rauros/Rauros|The Anduin leaves Nen Hithoel in a great fall. Aragorn, Legolas and Gimli sent Boromir’s funeral boat over its edge.
73 Gm 325 623 204 Emyn Muil|A tangle of broken cliffs separated the hobbits from the marshes. Gollum overtook them as they searched for a way down.
74 Hl 311 605 151 Argonath/The Argonath/Pillars of the Kings/Gates of Argonath|Two stone kings, Isildur and Anárion, stand on either side of the Anduin with raised hands facing the northern approach.
75 Hr 317 472 237 Westfold|The people of western Rohan fled towards the mountains as Saruman’s armies crossed the Isen.
76 Hl 328 450 242 Fords of Isen/Ford of Isen|The road west crossed the river at a broad ford. Two battles here opened the way for Saruman’s army to enter Rohan.
77 Fb - - - Battle of the Morannon/Battle of the Black Gate|Aragorn brought the captains of the West to the Black Gate as a diversion, drawing Sauron’s attention away from Frodo and Sam.
78 Xf - - 115 Carn Dûm|The Witch-king held court in this mountain fortress in the north of Angmar. His armies were finally defeated at Fornost in T.A. 1975.
79 Fb - - - Battle of Dagorlad|The Last Alliance defeated Sauron’s armies outside Mordor and pushed on to the siege of Barad-dûr.|S.A. 3434
80 Ce 447 534 - Galadriel and Celeborn|The Lord and Lady of Lórien received the Fellowship in their tree-top hall after the escape from Moria.|17 January, T.A. 3019"""
for line in BASE.splitlines():
    body,desc,date=(line+'||').split('|')[:3]
    no,code,y,x,refs,name=body.split(' ',5)
    add(code,name,None if y=='-' else [int(y),int(x)],desc,refs.strip('-'),pins[int(no)-1],date)

# Spreadsheet row IDs. Sites smaller than the scale of the map use an estimated pin.
MORE="""Gm 487 499 174 Caradhras/Redhorn/Barazinbar|The Redhorn Pass climbs the flank of this peak. A blizzard turned back the Fellowship and sent them down towards Moria.
Gm 474 497 175 Celebdil/Zirakzigil/Silvertine|The Endless Stair led from the depths of Khazad-dûm to a tower on this summit.
Gp 239 691 262 Cirith Ungol/Pass of the Spider|A steep route over the Mountains of Shadow led past Shelob’s tunnels to the watchtower on the Mordor side.
Gr 314 683 - Dagorlad/Battle Plain|The graves of the Last Alliance once lay on this open plain before the Black Gate. The marshes crept over many of them.
Gr 470 504 177 Dimrill Dale/Azanulbizar/Nanduhirion|In this valley outside Moria the Dwarves took their revenge on Azog, but Dáin refused to lead them back through the eastern gate.
Hl 258 664 266 Henneth Annûn/Window of the Sunset|A curtain of falling water concealed Faramir’s refuge in the hills of Ithilien.
Hs 161 634 325 Pelargir|The Faithful of Númenor founded this port on the Anduin. Aragorn captured the Corsair fleet here and sailed upriver to Minas Tirith.
Gw 301 653 205,252 Dead Marshes/Mere of Dead Faces|Gollum led the hobbits between pools where pale lights flickered over the faces of the dead.
Bs 555 274 65 Bywater|This village beside the Water lay just east of Hobbiton. The Cotton family helped rally its residents against the ruffians.
Br 553 227 42 Westmarch|King Elessar extended the Shire westwards to the Tower Hills, where the Fairbairns kept the Red Book.
Hs 173 487 289 Dol Amroth|Prince Imrahil ruled the coasts of Belfalas from this castle above the sea.
Es 447 534 197 Caras Galadhon/City of the Trees|The Galadhrim built their capital on platforms high among the branches of enormous mallorn trees.
Gw 450 516 170 Silverlode/Celebrant/Kibil-nâla|This mountain river flows down from the Mirrormere, through Lórien and into the Anduin.
Hl 253 505 300 Erech/Hill of Erech|At a great black stone on this hill the Men of the Mountains once swore an oath to Isildur.
Hl 277 511 234 Dunharrow/Dúnharg|A zigzag path climbed past carved Púkel-men to the refuge where the Riders gathered before setting out for Gondor.
Gt 539 631 4,7,160,329 Mirkwood/Greenwood the Great/Great Wood/Eryn Galen/Eryn Lasgalen/Wood of Greenleaves|A shadow spreading north from Dol Guldur gave Greenwood a darker name. Bilbo and the Dwarves crossed the forest along the Wood-elves’ path.
Gr 517 568 81 Gladden Fields/Loeg Ningloron|Reeds and yellow irises grew around the mouth of the Gladden. Isildur lost the One Ring here as he tried to swim across the Anduin.
Hl 511 308 349 Sarn Ford|The southern road from the Shire crossed the Brandywine here. The Black Riders scattered the Rangers guarding the ford.
Hs 608 318 26,143 Fornost/Fornost Erain/Norbury/Kings’ Norbury/Deadmen’s Dike|The last northern kings ruled from the southern end of the North Downs until the Witch-king drove them out.
Hs 599 253 140 Annúminas|Elendil chose the shore of Lake Evendim for his capital. Later kings moved their court east to Fornost.
Gw 611 261 141 Lake Evendim/Nenuial|The Brandywine rises in this lake beneath the Hills of Evendim.
Bl 558 262 62 Bag End|Bilbo’s green front door opened on to the slope of the Hill. Frodo inherited the smial and later left it to Sam.
Hl 553 334 117 The Prancing Pony/Prancing Pony|Bree’s inn had rooms for guests of two sizes. Here the hobbits first met a Ranger known as Strider."""
def build(records):
    for line in records.splitlines():
        details,desc=line.split('|')
        code,y,x,refs,name=details.split(' ',4)
        add(code,name,None if y=='-' else [json.loads(y),json.loads(x)],desc,refs.strip('-'))
build(MORE)
def write():
    # Keep the label on the water and the Fellowship on the eastern bank.
    next(p for p in places if p['name']=='Mirrormere')['routeCoords']=[469.125,502.1875]
    assert all(p['description'].endswith('.') and p['name'] for p in places)
    assert all(p.get('offMap') if p['coords'] is None else 
               (0<=p['coords'][0]<=768 and 0<=p['coords'][1]<=1024) for p in places)
    assert used==set(sheet), 'Workbook coverage mismatch'
    assert len(pins)==len(BASE.splitlines()), 'Source pins changed, review BASE'
    assert sum(len(p['quests']) for p in places)==sum(len(q['pins']) for q in layers['quests'])
    assert len([p for p in places if p.get('offMap')])==4
    for p in places:
        p['description']=p['description'].replace("'", "’")
    assert len(set(norm(p['name']) for p in places))==len(places)
    names=[norm(n) for p in places for n in [p["name"], *p["aliases"]]]
    assert len(set(names))==len(names), 'Duplicate name or alias'
    out=[{k:v for k,v in p.items() if k!='rows'} for p in places]
    Path('places.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
    print(len(out),Counter(p['group'] for p in places),len(used),'of',len(sheet),'workbook references')
    print(len(names)-len(out), 'aliases',sum(1 for p in out if p['coords']), 'pins')
build("""Gr 481 722 9,84 Wilderland/Rhovanion/The Wild|Travellers from Eriador used this name for the lands beyond the Misty Mountains, from the Vales of Anduin to the country east of Mirkwood.
Hs 460 373 11 Tharbad|The North-South Road crossed the Greyflood here. Boromir lost his horse trying to ford the river after the bridge had fallen into ruin.
Hr 394 421 12 Dunland|The Dunlendings lived on the western slopes of the Misty Mountains. Their quarrel with Rohan gave Saruman willing allies.
Gw 543 436 14 Hoarwell/Mitheithel|The East Road crosses this river at the Last Bridge. Downstream the Hoarwell meets the Loudwater.
Gm 610 138 16,72 Blue Mountains/Ered Luin/Mountains of Lune/Ered Lindon|These peaks once divided Beleriand from Eriador. Thorin’s people lived in the range after the loss of Erebor.
Gt 561 338 20 Chetwood|A wood east of Bree sheltered the village of Archet. Strider led the hobbits through it to avoid the main road.
Hr 163 508 24 Belfalas|The coastal fief of Prince Imrahil stretched south from the heights of Dol Amroth.
Gw 621 203 25 Lune/Lhûn/River Lune|The river descends from the north to a gulf beside the Grey Havens.
Xr 672 405 29 Angmar/Witch-realm of Angmar|The Lord of the Nazgûl waged war on the divided kingdoms of Arnor from this northern realm.
Bm 545 228 30 Far Downs|These hills marked the western edge of the Shire before the addition of the Westmarch.
Br 581 279 33 Greenfields|Bandobras Took and his neighbours turned back an invading band of Orcs here in T.A. 2747.
Bs 550 243 34 Michel Delving/Michel Delving on the White Downs|The Shire’s mayor presided over the Free Fair at this town on the White Downs.
Bs 546 263 36 Tuckborough|The Took family lived here in the western Green Hills, a short walk from the Great Smials.
Bm 554 241 37 White Downs|A line of chalk hills rises near Michel Delving in the west of the Shire.
Br 545 287 38 Marish/The Marish|Low fields along the Brandywine favoured farmers such as the Maggots of Bamfurlong.
Br 554 282 39 Eastfarthing|The eastern quarter of the Shire included the Marish, Bridgefields and much of Woody End.
Gm 550 209 41 Tower Hills/Emyn Beraid|From the westernmost of the three white towers an observer could look out across the Gulf of Lune.
Br 555 252 43 Westfarthing|Hobbiton, Michel Delving and the Took country all lay in this western quarter of the Shire.
Bl 547 263 44 Great Smials|Many generations of Tooks made their home in this extensive system of tunnels above Tuckborough.
Bl 551 293 45 Brandy Hall|The home of the Masters of Buckland spread through Buck Hill above the river.
Br 533 265 47 Southfarthing|Warm fields in the southern Shire yielded the most celebrated varieties of pipe-weed.
Bs 528 267 48 Longbottom|Tobold Hornblower grew pipe-weed in his garden here. Longbottom Leaf took its name from the village.
Hp 497 343 50,123 Greenway/North Road/North-South Road/Old South Road|The highway from Fornost to Gondor became so little used in the north that grass grew over the paving.
Br 574 264 51 Northfarthing|The Shire’s northern quarter extended from settled farmland to the high North Moors.
Hr 230 653 55 Reunited Kingdom/Kingdom of Arnor and Gondor|From Minas Tirith King Elessar took up the crowns of the two ancient realms of the Dúnedain.
Bs 550 219 56 Undertowers|Elanor Gamgee and Fastred established their family home beneath the Tower Hills in the new Westmarch.
Bm 559 262 63 The Hill/Hobbiton Hill|The windows of Bag End looked out from the sunny side of this hill above Hobbiton.
Bl 556 266 64 Ivy Bush|At this inn on the Bywater road, the Gaffer defended the Baggins family against a great deal of local gossip.
Bp 557 263 66 Bagshot Row|The Gamgees lived at Number Three, below the gardens of Bag End.
Gw 613 681 69 Long Lake|The Forest River joins the Running here, close to the wooden quays of Lake-town.
Hp 555 365 71,85,119,126 East-West Road/Great East Road/East Road/Old Road/The Road|From the Grey Havens the road led past the Shire and Bree to the approaches of Rivendell.
Bl 555 273 75 Green Dragon/Green Dragon Inn|At this inn in Bywater, Sam Gamgee and Ted Sandyman argued about the strange things abroad in the Shire.
Br 587 263 76 North Moors|High country along the northern border of the Shire was one of the likeliest places for a winter snowfall.
Bs 561 263 77 Overhill|North of Hobbiton Hill, this village was home to Sam’s cousin Hal, who claimed to have seen a walking tree.
El 552 205 78,363 White Towers/Towers of the West/Three Towers|Gil-galad raised three towers for Elendil near the western edge of the future Shire.
Xl 254 723 82 Cracks of Doom/Crack of Doom|A deep fissure in the heart of Orodruin opened into the fire that could unmake the One Ring.
Bl 555 295 86 Crickhollow|Frodo bought a house here to give the impression he was retiring to Buckland.
Bs 551 294 87 Bucklebury|This village grew around the home of the Brandybucks on the east bank of the Brandywine.
Bl 550 291 88 Bucklebury Ferry|The hobbits crossed the river by ferry while a Black Rider searched the opposite bank.
Bp 558 263 89 Hill Road|This lane led up Hobbiton Hill past Bagshot Row towards Bag End.
Br 546 260 90 Tookland/Took-land|The Tooks held the hill country around Tuckborough and resisted the ruffians during the occupation.
Br 546 272 91,95 Green Hill Country/Green Hills|Wooded hills stretch across the middle of the Shire, separating the Took country from the plains to the south.
Br 556 269 92 Water-valley/Valley of the Water|Hobbiton and Bywater shared this green valley along the Water.
Bs 546 279 93 Woodhall|The hobbits camped with Gildor’s company above this settlement on the edge of Woody End.
Bs 550 287 94 Stock|Roads from Tookland and the Brandywine Bridge met in this village by the river.
Bt 546 277 96 Woody End|Frodo, Sam and Pippin met a company of High Elves in the woods of the Eastfarthing.
Br 552 280 98 The Yale/Yale|This little district lay between Woody End and the East Road, west of Stock.
Gw 300 107 99 Great Sea/Belegaer/Sundering Seas/Western Sea|Ships sailing west from the Grey Havens entered the sea that once separated Middle-earth from Aman.
Bw 563 272 100 The Water|This stream passes Hobbiton and Bywater on its way to the Brandywine.
Bl 550 286 101 Golden Perch|Pippin hoped to sample the celebrated beer at this Stock inn on the way to Buckland.
Bm 552 293 102 Buck Hill|A great network of rooms and passageways formed Brandy Hall within this hill.
Bs 541 289 103 Rushey|A village among the low fields of the Marish, downstream from Stock.
Bl 548 297 104,107 High Hay/The Hedge|The Bucklanders planted a tall hedge along the Old Forest to keep its advancing trees at bay.
Bs 536 300 105,113 Haysend|The hedge of Buckland ended at this settlement near the meeting of the Withywindle and the Brandywine.
Gw 543 306 106 Withywindle|The stream flows out of the downs and through the Old Forest, where an ancient willow watches its banks.
Bs 563 282 108 Budgeford/Budgeford in Bridgefields|The Bolgers lived near this ford across the Water, north of Whitfurrows.
Br 563 285 109 Bridgefields|The Eastfarthing country around Budgeford took its name from the nearby Brandywine Bridge.
Bl 551 300 110 Bonfire Glade|The Bucklanders once cut down a belt of encroaching trees and burned them in a clearing inside the forest.
Gm 543 321 111,112 Barrow-downs/Tyrn Gorthad/Downlands|Ancient burial mounds line these grassy hills between Bree and the Old Forest.
Gl 541 322 114 Great Barrows/Barrows|Among the treasures of these tombs Tom Bombadil found blades forged long ago for the wars against Angmar.
Gm 554 335 116 Bree-hill|The houses of Bree climbed the western slope. On the other side stood the hobbit village of Staddle.
Hr 556 336 118 Bree-land|Bree, Staddle, Combe and Archet formed a small island of settlement amid the wilderness of Eriador.
Bs 553 337 120 Staddle|Hobbit families settled on the far side of the hill from Bree.
Hs 556 337 121 Combe|One of Bree-land’s four villages, tucked into a valley east of Bree-hill.
Hs 559 338 122 Archet|The most secluded of the Bree villages lay among the trees of Chetwood.
Gw 563 353 125 Midgewater Marshes|Strider led the hobbits through these insect-ridden pools to reach the Weather Hills unseen.
Hl 555 346 127 Forsaken Inn|Eastbound travellers leaving Bree passed this lonely inn on the way towards Weathertop.
Gm 640 475 129 Ettenmoors/Troll-fells/Coldfells|Trolls haunted the wild uplands north of Rivendell and the upper Hoarwell.
Gw 414 325 130 Greyflood/Gwathló|The broad river runs from the marshes near Tharbad down to the sea at Lond Daer.
Gr 622 470 132 Ettendales|The valleys below the Ettenmoors lay in the wild country north of the East Road.
Gp 573 525 135 High Pass/Pass of Imladris|This crossing over the Misty Mountains connected Rivendell with the valley of the upper Anduin.
Gl 586 558 136 Carrock/The Carrock|Beorn cut steps into a great rock in the Anduin. The Eagles left Bilbo and his companions on top of it.
Gm 626 343 142 North Downs|The old city of Fornost stood at the southern end of these hills in northern Eriador.
Gr 559 948 154,260 Rhûn/Eastlands/The East|Beyond the lands of Dale and the inland sea, many peoples lived in the vast eastern reaches of Middle-earth.
Gr 25 774 155 Harad/Haradwaith/The South|The road south crossed the Harnen into the lands of the Haradrim. This map shows only their northern border.
Bl 560 291 346,347 Buckland Gate/Hay Gate|A gate at the northern end of the High Hay controlled entry from the Brandywine Bridge.
Bl 561 288 348 Bridge Inn|Travellers approaching the Brandywine Bridge from the west could once stop here for the night.
Bs 557 279 350 Frogmorton|Shirriffs took the returning hobbits to the inn at Frogmorton on the road home from Bree.
Bs 559 283 351 Whitfurrows|The East Road passed this village on its way from Frogmorton to the Brandywine Bridge.
Bl 549 243 352 Lockholes|The ruffians used storage tunnels at Michel Delving as prison cells. Lobelia and Fredegar were among those released.
Bl 551 274 353 Three-Farthing Stone|A roadside marker stood where the Eastfarthing, Westfarthing and Southfarthing met.
Bw 556 274 354 Bywater Pool/The Pool|The Water widened beside the village of Bywater, where the Cottons lived.
Bp 553 273 355 South Lane|This lane led from Bywater towards the Cotton family farm.
Bs 551 257 356 Waymeet/Waymoot|A crossroads village west of Bywater where local routes met the East Road.
Bp 554 275 357 Bywater Road|The lane from the East Road towards Bywater became the scene of the Shire’s last battle.
Bl 557 261 358 Old Grange|One of the old buildings lost during the changes the ruffians made around Hobbiton.
Bs 577 253 359 Hardbottle|Lobelia Sackville-Baggins retired to her Bracegirdle relatives here after her release from the Lockholes.
Bs 569 280 360 Scary|Fredegar Bolger led resistance to the ruffians from the hills around this village in the Eastfarthing.
Bl 557 264 361 Party Field|A great tree stood in the field below Bag End where Bilbo held his farewell party.
Bp 547 281 362 Stock Road|A lane ran through the Green Hills and Woody End towards the village of Stock.""")
build("""Xr 232 676 159,272,339 Morgul Vale/Imlad Morgul/Valley of the Wraiths|A pale road wound up this valley towards Minas Morgul. The hobbits climbed away from it as the Witch-king rode out.
Hl 530 600 161 Rhosgobel|Radagast the Brown made his home near the western edge of Mirkwood. Its exact position is uncertain.
Xf 356 450 162 Orthanc|The black tower at the centre of Isengard held a seeing-stone. From its roof Gandalf escaped on the back of Gwaihir.
Gp 325 449 164 Gap of Rohan/Gap of Calenardhon|The space between the Misty and White Mountains gave armies and travellers a route between Eriador and Rohan.
Gw 523 546 168 Gladden/Sîr Ninglor/Gladden River|A stream from the Misty Mountains enters the Anduin through fields of reeds and yellow irises.
Gp 482 497 169 Redhorn Pass/Redhorn Gate/Pass of Caradhras|An exposed road over the mountains linked Hollin with the head of the Dimrill Dale.
El 565 494 171 Last Homely House/House of Elrond/Last Homely House East of the Sea|Bilbo retired to Elrond’s house in Rivendell to write, translate and finish the account of his travels.
Gm 480 504 176 Fanuidhol/Cloudyhead/Bundushathûr|One of three mountains beneath which the Dwarves excavated the halls of Khazad-dûm.
Gp 478 502 178 Dimrill Stair|The eastern descent from the Redhorn Pass led down beside a series of small falls.
Gw 468 501 179 Mirrormere/Kheled-zâram|Durin looked into this dark lake and saw stars like a crown above his reflection.
Gm 203 686 181,253,318 Mountains of Shadow/Ephel Dúath/East-mountains|The western and southern walls of Mordor meet in this long and forbidding range.
Hr 200 430 183,295 Anfalas/Langstrand|The long coast of western Gondor lay between the Blackroot and the Lefnui.
Hr 169 602 184 Lebennin/Land of Five Rivers|Five rivers watered this southern province of Gondor. Its ports linked the Anduin with the Bay of Belfalas.
Dl 474 500 185,189 Dimrill Gate/East-gate of Moria/Great Gates|The survivors of the Fellowship came through these doors into daylight after the fall of Gandalf.
Gw 466 463 186 Sirannon/Gate-stream|The watercourse from Moria’s western gate ran towards the Glanduin. A dam left a deep pool in front of the doors.
Gw 467 471 187 Stair Falls/Stair-falls|Steps beside the falls of the Sirannon climbed to the western entrance of Moria.
Gw 450 498 192 Nimrodel|Legolas told the story of the Elf-maiden Nimrodel beside the stream that bears her name.
Gw 129 437 193 Bay of Belfalas|The great southern bay stretches from the western cape of Gondor towards the coasts of Harad.
Er 448 527 194 Naith of Lórien/The Naith/The Gore|The land between the Anduin and the Silverlode formed a wedge guarded by the Galadhrim.
Er 441 542 195 Egladil/The Angle of Lórien|The rivers drew together here at the southern end of the wooded heart of Lórien.
El 451 525 196 Cerin Amroth|On this flower-covered hill Aragorn and Arwen pledged themselves to each other.
Gw 306 607 200 Nen Hithoel|The waters of Anduin broaden into a long lake between the Argonath and the Falls of Rauros.
Gm 302 608 201 Tol Brandir/Tindrock Isle/The Tindrock|A sheer island rises between the hills of Seeing and Hearing above Rauros.
Gw 285 633 202 Nindalf/Wetwang|Water spread into marshland along the eastern bank of Anduin below the falls.
Gw 319 538 203 Entwash/Onodló|Flowing out of Fangorn, this wandering river divides the plains of Rohan before spreading into many mouths.
Gr 303 673 206 Noman-lands/No-man’s Lands|Pits and heaps of refuse covered the desolate ground between the Dead Marshes and the gate of Mordor.
Xp 294.84693646 693.38488887 207,256 Cirith Gorgor/Haunted Pass|The Black Gate sealed this narrow passage into the valley of Udûn.
Gr 386 649 209 Brown Lands|Once the site of gardens tended by the Entwives, this barren country lies east of the Anduin.
Gw 405 541 210 Limlight|Flowing east from Fangorn, the Limlight marked the northern boundary of Rohan.
Gm 302 614 212 Amon Lhaw/Hill of Hearing|The eastern lookout above Nen Hithoel faced Amon Hen across the water.
Gl 302 605 213 Parth Galen/Green Lawn|The Fellowship made its last camp as a company on the grassy shore beneath Amon Hen.
Gw 135 572 214,322 Ethir Anduin/Mouths of Anduin/The Ethir|At the coast of Gondor the Great River divided into many channels before reaching the sea.
Gm 313 596 221 East Wall of Rohan|These cliffs at the western edge of the Emyn Muil looked out over the open grasslands of the Eastemnet.
Hr 333 565 222 Eastemnet|The Three Hunters crossed the plains east of the Entwash in pursuit of the Orcs carrying Merry and Pippin.
Gm 375 462 223,228 Methedras/Last Mountain|At the southern end of the Misty Mountains this high peak overlooked Fangorn and the vale of Isengard.
Hl 313 538 224 Entwade|Riders travelling from the Eastemnet towards Edoras could ford the Entwash here.
Hl 290 505 226 Meduseld/Golden Hall/Golden Hall of Edoras|The hall of the kings of Rohan stood at the highest point in Edoras. Its tapestries told the history of the Mark.
Gl 379 482 229 Derndingle|In a deep hollow surrounded by trees the Ents debated whether to march on Isengard.
Gr 349 450 230,246 Nan Curunír/Wizard’s Vale|The upper Isen runs south through this valley past the walls of Isengard.
Dl 474 497 231 Durin’s Tower|The Endless Stair ended in a tower at the top of Celebdil. Gandalf’s struggle with the Balrog shattered it.
Gm 296 471 236 Thrihyrne|Three peaks rose behind Helm’s Deep at the western end of the White Mountains.
Hr 312 476 238 Westfold Vale/Westfold-valley|Settlements beneath the mountains looked to the Hornburg for protection against raiders from the west.
Hf 302 479 239,299 Hornburg/The Burg/Súthburg|A fortress on a spur of rock guarded the entrance to Helm’s Deep. A stone wall continued across the ravine.
Gm 301 479 240,243 Hornrock/The Rock|The Hornburg stood on this steep spur, high above the Deeping-stream.
Gr 307 480 241 Deeping-coomb|The approach to the Hornburg lay through this valley, where a forest of Huorns appeared overnight.
Gw 303 481 244 Deeping-stream|The stream flowed out of the Glittering Caves and through a culvert in the Deeping Wall.
Dl 298 477 245,345 Glittering Caves/Aglarond/Caves of Aglarond|Gimli explored the caverns behind Helm’s Deep and later brought a colony of Dwarves from Erebor to live here.
Gm 286 805 254,255 Ash Mountains/Ered Lithui/Ashen Mountains|The northern rampart of Mordor runs east from the Black Gate. A southern spur held the foundations of Barad-dûr.
Xf 297 692 257,263 Towers of the Teeth/Teeth of Mordor/Carchost and Narchost|Two watchtowers built by Gondor to contain the forces of Mordor eventually guarded Sauron’s gate.
Hr 211 666 264 Ithilien|The narrow province between the Anduin and the Mountains of Shadow became the domain of Faramir after the war.
Gr 408 558 267 Field of Celebrant|Eorl rode south to relieve the army of Gondor here. In return Cirion offered the Éothéod the land that became Rohan.
Gm 229 646 268 Mindolluin/Mount Mindolluin|The eastern end of the White Mountains rises above Minas Tirith. On its slopes Aragorn found a sapling of the White Tree.
Hp 250 672 269 Southward Road/Harad Road/South Road|A road leading south from the Black Gate traversed Ithilien and continued towards the lands of Harad.
Hl 231 673 270 Cross-roads/Crossroads of the Fallen King|The road between Osgiliath and Minas Morgul met the north-south road beside a defaced statue of a king.
Gw 229 673 271 Morgulduin/River of Sorcery|A pale stream flowed down the Morgul Vale and under the bridge leading to the gates of Minas Morgul.
Hm 237 643 278,316 Amon Dîn/Dîn|The first beacon west of Minas Tirith stood on this watch-hill above the plain of Anórien.
Hm 238 635 279 Eilenach|High above the Drúadan Forest the second beacon passed the signal west from Amon Dîn.
Hm 239 625 280 Nardol|The third of the northern beacons linked Eilenach and Erelas on the road towards Rohan.
Hm 241 614 281 Erelas|The fourth signal fire stood midway along the chain of seven beacons on Gondor’s northern frontier.
Hm 244 600 282,315 Min-Rimmon/Rimmon|The fifth beacon rose above the Great West Road in Anórien.
Hm 247 586 283 Calenhad|The sixth beacon carried a warning from Min-Rimmon to the last of the beacon hills.
Hm 249 571 284 Halifirien/Amon Anwar/Hill of Awe|Elendil’s tomb once lay on this wooded hill near the border between Gondor and Rohan.
Hf 233 658 285 Rammas Echor|The outer wall of the Pelennor ran from the hills north of Minas Tirith to the banks of the Anduin.
Hm 214 665 286 Emyn Arnen|These hills looked across the Anduin towards Minas Tirith. Faramir and Éowyn made their home here.
Hl 220 654 287 Harlond/Harlond of Gondor|Aragorn brought the captured Corsair ships to the quays south of Minas Tirith and joined the battle on the Pelennor.
Hr 206 639 288 Lossarnach|This region of flower gardens and mountain valleys supplied produce and soldiers to the White City.
Hr 253 607 290 Anórien|The Great West Road crossed this strip of Gondor between the White Mountains and the mouths of the Entwash.
Gw 459 914 291 Sea of Rhûn/Inland Sea|Far to the east of Mirkwood the Running River empties into this enclosed sea.
Hr 226 555 292 Ringló Vale|A valley running down from the White Mountains towards the havens of Edhellond.
Gw 235 488 293,305 Morthond/Blackroot/River Blackroot|The river rises near the southern end of the Paths of the Dead and runs towards the Bay of Belfalas.
Hr 229 538 296 Lamedon|A hill country in southern Gondor where the Grey Company passed on its way from Erech towards the coast.
Gm 215 422 297 Pinnath Gelin/Green Hills of Gondor|These hills bordered the long coast of Anfalas. Their lord Hirluin led his men to the defence of Minas Tirith.
Gm 271 511 301,303 Dwimorberg/Haunted Mountain|A dark doorway under this peak marked the northern entrance to the Paths of the Dead.
Gr 281 506 302 Harrowdale|The upper Snowbourn cuts a narrow valley between the heights above Edoras and the refuge of Dunharrow.
Gt 274 512 304 Dimholt|A dark wood stood between Dunharrow and the door beneath the Haunted Mountain.
Gp 240 518 307 Tarlang’s Neck|The road from the Blackroot Vale passed through this gap in the hills on its way to Lamedon.
Gw 297 514 308 Snowbourn|The river rises beneath the Starkhorn and passes Edoras before turning east to join the Entwash.
Gm 271 504 309 Starkhorn|Snow on this high peak fed the sources of the Snowbourn at the head of Harrowdale.
Hr 230 656 310 Pelennor Fields/Pelennor/Fields of the Pelennor|The farms and orchards outside Minas Tirith lay within a second ring of defences, the Rammas Echor.
Hp 230 658 311 Causeway|A raised road linked the gate of Minas Tirith with the western approaches of Osgiliath.
Hf 231 659 312 Causeway Forts/Guard-towers upon the Causeway|Twin forts protected the gap in the Rammas Echor where the main road entered the Pelennor.
Hf 261 654 313 Cair Andros/Ship of Long Foam|A long island split the Anduin north of Osgiliath. Its garrison guarded a crossing into Anórien.
Gt 242 634 314 Drúadan Forest/Tawar-in-Drúedain|Ghân-buri-Ghân and the Drúedain guided the Riders through their woodland to bypass enemy forces on the road.
Gp 241 631 317 Stonewain Valley|The forgotten road through this valley allowed Théoden’s army to approach Minas Tirith unseen.
Gt 241 640 319 Grey Wood|The trees near Amon Dîn hid the eastern outlet of the Stonewain Valley.
Gr 87 910 320 Khand|Beyond the southeastern mountains of Mordor lived the Variags, who fought for Sauron on the Pelennor.
Gw 218 529 326 Ciril/Kiril|The Ciril runs out of Lamedon and passes the town of Calembel before joining the Ringló.
Hs 168 570 327 Linhir|At the fords near this southern town Aragorn found men of Gondor fighting a force from the Corsair fleet.
Gw 186 580 328 Gilrain|The river flows south from the White Mountains to meet the Serni near Linhir.
Xf 239 695 332 Tower of Cirith Ungol/Tower of the Pass|Orcs carried Frodo here after Shelob struck him. Sam passed the Silent Watchers to find him in the upper chamber.
Xp 277 706 333,334 Isenmouthe/Carach Angren|An inner line of defence barred the road between the valley of Udûn and the plateau of Gorgoroth.
Gm 252 698 335 Morgai|Frodo and Sam followed the trough between this inner ridge and the Mountains of Shadow.
Xr 286 698 337 Udûn/Valley of Udûn|Between the Black Gate and the Isenmouthe lay a valley where Sauron assembled troops for the final battle.
Xf 283 687 338 Durthang|A castle on a spur of the Mountains of Shadow overlooked the western end of Udûn.
Xl 254 724 340,341 Sammath Naur/Chambers of Fire|A passage in the side of Mount Doom led into the chamber where Sauron had made the Ring.
Hl 262 660 342 Field of Cormallen|Frodo and Sam awoke in Ithilien after the fall of Sauron. The captains of the West honoured them here.
Gw 165 835 343 Lake Núrnen/Sea of Núrnen/Núrnen|Rivers from the mountains gathered in this salt lake in southern Mordor.
Hl 291 506 344 Barrowfield/Barrowfield of Edoras|The burial mounds of the kings of Rohan flanked the approach to Edoras.
Hf 306 480 - Helm’s Dike/Helm’s Dyke|An outer earthwork ran across the Deeping-coomb below the Hornburg.""")
# Additional features labelled on the original artwork, geography and sites
# encountered along the two main journeys.
build("""Gr 729 613 - Forodwaith/Northern Waste|The cold of the far north outlasted the destruction of Morgoth’s strongholds.
Gw 722 239 - Icebay of Forochel/Forochel|A ship sent by Círdan to rescue King Arvedui foundered in the ice of this northern bay.
Gl 690 54 - Himling/Himring/Isle of Himling|The hill where Maedhros once held a fortress remained above the sea when much of Beleriand sank.
Er 599 68 - Forlindon/North Lindon|Gil-galad held his court in the northern half of Lindon between the mountains and the sea.
Er 485 116 - Harlindon/South Lindon|Elves settled this coastal country south of the Gulf of Lune after the ruin of Beleriand.
Es 565 84 - Forlond/North Haven|An Elven harbour on the northern shore of the Gulf of Lune received the fleet sent to assist the kingdom of Arthedain.
Es 525 130 - Harlond of Lindon/South Haven/Harlond in Lindon|This southern port faced Forlond across the gulf, far from the Gondorian harbour of the same name.
Gw 540 139 - Gulf of Lune/Gulf of Lhûn|The sea broke through the Blue Mountains here at the end of the First Age.
El 552 204 - Elostirion|Elendil’s westernmost seeing-stone looked out across the sea from the tallest of the White Towers.
Gm 619 245 - Hills of Evendim/Emyn Uial|Twilight gave these hills west of Lake Evendim their Elvish name.
Hr 631 298 - Arthedain|The northwestern part of Arnor outlasted the two other kingdoms born of its division.
Hr 590 442 - Rhudaur|The eastern successor to Arnor lay between the Weather Hills and the mountains around Rivendell.
Hr 514 366 - Cardolan|Princes of Cardolan once defended the country south of the East Road against Angmar.
Gm 584 370 - Weather Hills|A line of hills led the hobbits south towards the ruined tower on Weathertop.
Gm 535 366 - South Downs|A ridge of hills stretched eastwards from the Greenway south of Bree.
Gt 565 463 - Trollshaws/Troll-woods|Thick woods covered the hills beyond the Last Bridge. Here the hobbits recognised the trolls of Bilbo’s story.
Gr 526 438 - The Angle/Angle of Mitheithel and Bruinen|The rivers Hoarwell and Loudwater enclose this triangle of land south of the Trollshaws.
Gw 452 418 - Glanduin|Water from the mountains south of Moria reached the Greyflood through the marshes of Swanfleet.
Gw 461 394 - Swanfleet/Nîn-in-Eilph|Swans gathered along the marshy lower reaches of the Glanduin by Tharbad.
Gr 450 294 - Minhiriath|The country between the Brandywine and Greyflood once carried great forests.
Gt 403 219 - Eryn Vorn/Dark Forest|Ancient woodland survived on this headland south of the Brandywine’s mouth.
Gr 375 353 - Enedwaith/Enedhwaith|The land between the Greyflood and Isen separated the northern and southern realms of the Dúnedain.
Hs 381 299 - Lond Daer/Lond Daer Enedh/Vinyalondë|Númenórean sailors once loaded timber at a haven near the mouth of the Greyflood.
Es 464 458 - Ost-in-Edhil|Sauron destroyed this city of the Elven-smiths in the Second Age. Its exact site is lost. The atlas places the ruins beside the Sirannon, along the old road to Moria.
Gm 697 456 - Mountains of Angmar|The northern arm of the Misty Mountains stretched towards the Witch-king’s fortress at Carn Dûm.
Dm 671 505 - Mount Gundabad/Gundabad|Tradition places the awakening of Durin here. In later ages Orcs held the mountain at the northern end of the Misty Mountains.
Gm 671 606 - Grey Mountains/Ered Mithrin/Gray Mountains|Dwarves mined these northern mountains until dragons drove many of them to Erebor and the Iron Hills.
Gr 670 680 - Withered Heath|Dragons bred in the dry country between the eastern arms of the Grey Mountains.
Dm 634 807 - Iron Hills/Emyn Engrin|Dáin Ironfoot marched west with five hundred Dwarves from these iron-rich hills to support Thorin at Erebor.
Gw 650 526 - Langwell|This stream from near Mount Gundabad joins the Greylin to form the Anduin.
Gw 655 549 - Greylin|One of the two headwaters of the Anduin, flowing south from the Grey Mountains.
Gw 618 546 - Rushdown|A short stream runs east from the northern Misty Mountains to the upper Anduin.
Gr 560 570 - Vales of Anduin/Vale of Anduin|The river valley between the Misty Mountains and Mirkwood was once home to the ancestors of the Hobbits.
Hl 575 565 - Old Ford/Ford of Carrock|The old eastward road crossed the Great River below the Carrock.
Hp 578 634 - Old Forest Road/Old Dwarf Road/Men-i-Naugrim|A road cut through the breadth of Mirkwood once carried trade between the Dwarves of the east and west.
Ep 607 617 - Elf-path/Elven Path/Forest Path|Beorn sent Thorin’s company along the northern track through Mirkwood and warned them to stay on it.
Gw 629 610 - Forest River|Flowing beneath the halls of Thranduil, this stream carried barrels and thirteen hidden passengers to the Long Lake.
Gw 605 636 - Enchanted River/Enchanted Stream|Bombur fell into the black water while crossing by boat and slept for days.
Gm 592 643 - Mountains of Mirkwood/Emyn-nu-Fuin|These forested heights run across northern Mirkwood above the old road.
Gr 497 674 - East Bight|Generations of woodcutters left a deep open bay in the eastern edge of Mirkwood.
Er 626 639 - Woodland Realm/Realm of Thranduil|The Wood-elves withdrew towards the Forest River as the shadow in southern Mirkwood grew.
Gw 536 767 - Celduin/River Running/Running River|From a spring in the Lonely Mountain the river passes through Dale and the Long Lake on its way to the Sea of Rhûn.
Gw 584 801 - Carnen/Redwater|The Redwater gives the Iron Hills an outlet south to the Running River.
Dl 632.47753846 678.24246154 - Front Gate of Erebor/Great Gate of Erebor|The River Running emerged from the mountain near the great entrance that Smaug used.
Dl 636 677 - Secret Door of Erebor/Side-door/Back Door|The final light of Durin’s Day revealed the keyhole in the western wall of the Lonely Mountain.
Dm 628 677 - Ravenhill|From an old watch-post above Dale, Bilbo watched the armies gather for battle.
Dl 635 681 - Great Hall of Thráin/Hall of Thráin|At the roots of Erebor, Smaug slept on the treasure of Durin’s Folk. Bilbo crept into this lowest hall and carried away a two-handled cup.
Xw 588 530 - Gollum’s Lake/Underground Lake|Gollum paddled a small boat between his island and the shore of this lake beneath Goblin-town.
Gm 586 547 - Eagles’ Eyrie/Great Shelf|After rescuing the travellers from the burning trees, the Eagles carried them to the high ledges of their home.
Dl 468 475 - Doors of Durin/West-gate of Moria/West-door of Moria/Hollin Gate|Narvi made the doors and Celebrimbor drew the signs. The Elvish word for friend opened the gate.
Dl 473 491 - Chamber of Mazarbul/Chamber of Records/Balin’s Tomb|In a room lit by a narrow shaft the Fellowship found Balin’s tomb and the damaged record of his colony.
Dl 473 498 - Bridge of Khazad-dûm/Durin’s Bridge|A narrow span guarded the eastern halls of Moria. Gandalf broke it beneath the Balrog.
Dl 474 496 - Endless Stair|A spiral stair rose from the lowest dungeon beneath Moria to Durin’s Tower on Celebdil.
Dl 468 502 - Durin’s Stone|Gimli brought Frodo to this worn pillar on the shores of the Mirrormere.
Gl 388 493 - Wellinghall/Treebeard’s House|Treebeard offered Merry and Pippin shelter and an unusual drink beside a fall of clear water.
Gr 366 566 - The Wold|The upland pastures of northern Rohan lay between Fangorn and a great bend of the Anduin.
Hr 334 516 - Westemnet|The Entwash separated this western grassland of Rohan from the Eastemnet.
Hr 277 549 - Eastfold|The road from Edoras followed the southern edge of this district towards the border with Gondor.
Gw 410 583 - North Undeep|The first of two great eastward bends in the Anduin beside the Wold made the river easier to cross.
Gw 368 598 - South Undeep|A second bend carried the Great River around the eastern side of the Wold.
Gw 274 602 - Mouths of the Entwash/Entwash Delta|The Entwash split into many slow channels as it neared the Anduin.
Gw 302 419 - Adorn|The river descends from the White Mountains to join the Isen west of the Gap of Rohan.
Hf 302 481 - Deeping Wall|A stone wall stretched from the Hornburg across the mouth of Helm’s Deep. Saruman’s forces breached it above the culvert.
Hr 239 327 - Drúwaith Iaur/Old Púkel-land|The wooded country west of the White Mountains sheltered descendants of the Drúedain.
Gl 156 264 - Andrast/Ras Morthil|The long southwestern cape of Gondor points out into the Great Sea.
Gw 238 364 - Lefnui|This river marked the western edge of settled Gondor beside the hills of Anfalas.
Gw 213 539 - Ringló|This river flows through Lamedon and joins the Blackroot on the way to Edhellond.
Es 199 504 - Edhellond|An Elven haven once stood near the meeting of the Ringló and Blackroot. Amroth’s ship departed from here.
Hs 216 530 - Calembel|The Grey Company passed through this town on the Ciril while riding to intercept the Corsairs.
Gw 171 582 - Serni|The Serni meets the Gilrain near Linhir on the coast of Lebennin.
Gw 209 614 - Celos|This mountain stream joined the Sirith in the province of Lebennin.
Gw 200 622 - Sirith|The river runs down from the White Mountains to enter the Anduin at Pelargir.
Gw 211 647 - Erui|The road south from Minas Tirith crossed this river close to the fields of Lossarnach.
Gl 119 536 - Tolfalas/Isle of Tolfalas|A rocky island sheltered the mouths of the Anduin from the open bay.
Gw 140 650 - Poros|The southern road to Harad crossed the Poros beyond the hills of Ithilien.
Hl 142 666 - Crossings of Poros/Fords of Poros|Gondor and Rohan fought a joint battle here against the Haradrim. The sons of King Folcwine fell in the defence.
Gr 89 621 - South Gondor/Harondor|Gondor and Harad long disputed the dry lands between the Poros and Harnen.
Gw 35 701 - Harnen|The river runs west from the mountains near Mordor along the southern limit of Harondor.
Gr 31 858 - Near Harad|Only the northern fringe of the lands south of the Harnen appears here.
Xr 185 764 - Nurn/Núrn|Farms worked by enslaved people in southern Mordor supplied Sauron’s armies with food.
Xf 296.0018573 690.44820425 - Narchost|One of the two watchtowers overlooking the Haunted Pass and the Black Gate of Mordor.
Xf 297.9981427 693.55179575 - Carchost|A companion to Narchost above the Morannon, built when Gondor kept watch over Mordor.
Xl 239 688 - Shelob’s Lair/Torech Ungol|Shelob’s webs choked the tunnels between the stairways above the Morgul Vale and the high pass.
Xp 235 684 - Stairs of Cirith Ungol/Straight Stair/Winding Stair|Two long flights led Frodo, Sam and Gollum out of the valley towards the spider’s tunnels.
Hl 229 652 - Citadel of Gondor/Citadel of Minas Tirith|The highest circle of Minas Tirith contained the seat of the Stewards and the Court of the Fountain.
Hl 229 653 - White Tower of Ecthelion/Tower of Ecthelion/White Tower|The royal banner rose above this tower on the day Aragorn entered the city as king.
Hl 228 652 - Court of the Fountain/White Tree of Gondor|The White Tree stood beside a fountain on the highest level of Minas Tirith.
Hl 228 654 - Houses of Healing|Aragorn tended Faramir, Éowyn and Merry in these houses within the sixth circle of the White City.
Hl 227 652 - Rath Dínen/Silent Street|A road led from the city to the tombs of the kings and Stewards on the narrow shoulder of Mindolluin.
Hl 227 651 - House of the Stewards|Denethor ordered a funeral pyre for himself and his wounded son in the burial chamber of the Stewards.
Hl 265 665 - Forbidden Pool/Pool of Henneth Annûn|Gollum fished beneath the Rangers’ refuge until Frodo coaxed him away from the pool to save his life.
Hr 267 665 - North Ithilien|The northern half of Ithilien held Faramir’s hidden base and the Field of Cormallen.
Hr 186 666 - South Ithilien|From the Morgul Vale the road continued south through this province towards the Poros.""")
build("""Gm 338 442 - Dol Baran|At the foot of this last hill of the Misty Mountains, Pippin looked into the seeing-stone from Orthanc.
Hs 286 522 - Aldburg|Eorl settled here before his successors moved their court to Edoras. Éomer later commanded the East-mark from this hill.
Hr 286 517 - Folde/The Folde|The old heartland of the Mark lay below the mountains around Edoras and Aldburg.
Hs 310 467 - Grimslade|Grimbold, who fought in the battles at the Fords of Isen, came from this place in the Westfold. Its exact position is unknown.
Hs 280 506 - Upbourn|A small settlement on the Snowbourn in the valley south of Edoras.
Hs 278 508 - Underharrow|The path from this village in Harrowdale climbed towards the refuge of Dunharrow.
Hl 276 510 - Firienfeld|The Riders mustered on this high meadow above Harrowdale beneath the haunted mountains.
Gt 253 571 - Firien Wood/Firienholt|The forest around the last beacon of Gondor stretched across the border into Rohan.
Gw 259 569 - Mering Stream/Glanhír|This stream flowed through the Firien Wood and marked the eastern limit of Rohan.
Hp 256 591 - Great West Road/West Road|The highway followed the northern approaches of the White Mountains from Minas Tirith towards Edoras and the Fords of Isen.
Bl 558 261 - Underhill/Under-hill|Gandalf borrowed the name of this part of Hobbiton for Frodo to use while travelling in secret.
Bs 570 278 - Brockenbores/Brockenborings|The tunnels near Scary offered a hiding place for the hobbits who resisted the ruffians.
Bs 577 269 - Oatbarton|A farming settlement in the Northfarthing, on the road towards the hills south of Lake Evendim.
Bs 580 283 - Dwaling|This village lay in the northern reaches of the settled Shire, not far from the Brandywine.
Bs 547 258 - Tookbank|A small settlement of the Took country west of Tuckborough.
Bs 570 248 - Needlehole|The Water flowed past this Westfarthing village before entering Rushock Bog.
Bw 566 249 - Rushock Bog|A stretch of marshland lay along the Water to the northwest of Hobbiton.
Bs 563 239 - Nobottle|A village in the western Shire, on the far side of the bog from Hobbiton.
Bs 555 242 - Little Delving|A second settlement in the White Downs, north of Michel Delving.
Bs 538 293 - Deephallow|A village by the Brandywine near the southern end of the Marish.
Bs 534 287 - Willowbottom|Willowbottom stood beside the stream that carries the waters of the Green Hills east towards the Brandywine.
Bs 541 268 - Pincup|A village on the southern slopes of the Green Hills, within the Southfarthing.
Bs 544 295 - Standelf|A small Buckland village between Bucklebury and the southern end of the High Hay.
Bs 557 296 - Newbury|A Buckland settlement near the northern approaches to Bucklebury.
Bl 553 271 - Cotton’s Farm/Farmer Cotton’s Farm|The Cottons fed the returning travellers and helped them organise the resistance in Bywater.
Bl 557 279 - Floating Log/The Floating Log|The inn at Frogmorton became a base for Shirriffs under the new rules imposed across the Shire.
Bl 556 262 - Hobbiton Mill/Sandyman’s Mill|Ted Sandyman’s father worked the old mill before a larger brick building took its place.
Bl 558 264 - Party Tree|A great tree stood above the tables at Bilbo’s birthday feast. Sam later planted a mallorn seed on the same spot.
Bw 537 284 - The Shirebourn/Shirebourn|A stream that flowed from the Green Hills towards the eastern boundary of the Shire.
Bw 550 280 - Stock-brook/Stockbrook|Frodo’s shortcut crossed this stream on the way from Woody End towards the Marish.
Hl 553 332 - West-gate of Bree/West Gate of Bree|The keeper of Bree’s western gate challenged the four hobbits when they came in from the downs.
Gl 576 386 - Watchtower of Amon Sûl/Tower of Amon Sûl|The northern kingdom once kept a seeing-stone in the tower whose ruins crowned Weathertop.
Dl 589 137 - Thorin’s Halls/Thorin’s Hall|Thráin and Thorin made a home for the displaced Dwarves of Erebor in the Blue Mountains. Their exact settlement is uncertain.
Hl 570 462 - Trolls’ Cave/Troll-hoard|In the trolls’ hoard Gandalf and Thorin found Glamdring and Orcrist. Bilbo took a smaller blade that he later named Sting.
Dl 472 495 - Twenty-first Hall|The Fellowship slept among the pillars of this high hall on the seventh level of Moria.
Dl 474 499 - First Hall of Moria|Beyond Durin’s Bridge a final hall led out to the eastern gate and the Dimrill Dale.
Dl 473 497 - Second Hall of Moria|Fire rose through a fissure as the company fled towards the bridge at the far end of this hall.
Gl 468 474 - The Watcher’s Pool/West-gate Pool|A dark lake covered the approach to the Doors of Durin. The Watcher reached out of the water and seized Frodo.
El 441 545 - Haven of Lórien/Galadhrim’s Haven|Boats lay ready near the meeting of the Silverlode and the Great River for the Fellowship’s journey south.
Hl 300 603 - Seat of Seeing/Seat of Amon Hen|Frodo sat here wearing the Ring and saw armies moving across the lands of Middle-earth.
Xl 239 694 - Silent Watchers/Two Watchers|Two carved figures barred the entrance to the Tower of Cirith Ungol with a power that Sam resisted using Galadriel’s Phial.
Xp 256 738 - Sauron’s Road/Road to Mount Doom|A broad road from the Dark Tower climbed the eastern side of Mount Doom to the Sammath Naur.
Hl 228 655 - Great Gate of Minas Tirith/Great Gate of Gondor|The battering ram Grond broke the gates during the siege. Gandalf stood in the opening as the Witch-king rode in.
Hl 228 651 - Fen Hollen/Closed Door|A porter guarded the passage leading down from the sixth circle to the tombs on the Silent Street.
Hl 229 654 - White Hall/King’s Hall of Minas Tirith|In the Tower of Ecthelion the Stewards sat below the empty throne of Gondor.
Hl 230 654 - Merethrond/Great Hall of Feasts/Hall of Feasts|Aragorn gave a feast for Éomer’s company in this hall beside the White Tower.""")
# Historic or remote sites outside the extent of this Third Age map.
build("""Hr - - 17,59 Númenor/Westernesse/Andor/Elenna/Star-isle/Atalantë|The Edain settled this island far to the west of Middle-earth. The sea swallowed Númenor at the end of Ar-Pharazôn’s reign.
Es - - 139 Gondolin/Hidden City/Ondolindë|Turgon built his hidden city in the valley of Tumladen in Beleriand. Survivors of its fall escaped south towards the mouths of Sirion.
Hs - - 265 Umbar/Havens of Umbar|A fortified Númenórean haven on the coast of Harad became the base of the Corsairs who raided Gondor.
Gr - - 321 Far Harad|Beyond the countries of Near Harad lay the distant south. Men from this region fought on the Pelennor Fields.""")
if __name__=='__main__': write()
