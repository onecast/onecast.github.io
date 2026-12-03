/* One Cast: world data shared by the game page, the economy simulator and the SQL generator.
   Everything the server needs to referee a catch (spots, species, baits, gear, prices) starts here. */
(function(root){
'use strict';
var D={};

/* ---------- Regions, in the order you reach them. ticket = one-time price, then travel is free. ---------- */
D.REGIONS=[
 {id:'home',name:'Home waters',ticket:0,tier:0,by:'bus',blurb:'Where every angler starts. Ponds, famous bass lakes and your first legends.',color:'#5CF08A'},
 {id:'northwoods',name:'Northwoods',ticket:1000,tier:1,by:'bus',blurb:'Ice holes on huge frozen lakes. Walleye, pike and the first muskies.',color:'#9FD3F2'},
 {id:'greatlakes',name:'Great Lakes',ticket:2500,tier:2,by:'bus',blurb:'Inland seas. Lake trout, salmon and sturgeon in deep cold water.',color:'#6FA9D8'},
 {id:'mississippi',name:'Mississippi River',ticket:5000,tier:3,by:'bus',blurb:'Muddy backwaters full of giant catfish and alligator gar.',color:'#C9A06A'},
 {id:'everglades',name:'Everglades',ticket:8000,tier:4,by:'plane',blurb:'Mangroves and sawgrass. Peacock bass, snook, tarpon and a swamp legend.',color:'#8CC63F'},
 {id:'keys',name:'Florida Keys and Gulf',ticket:12000,tier:5,by:'plane',blurb:'Turquoise flats and offshore reefs. Your first saltwater giants.',color:'#46D8D0'},
 {id:'pnw',name:'Pacific Northwest and Alaska',ticket:20000,tier:6,by:'plane',blurb:'Salmon rivers, monster sturgeon and barn-door halibut.',color:'#7FB8A4'},
 {id:'pacific',name:'Pacific and Hawaii',ticket:35000,tier:7,by:'plane',blurb:'Open blue water. Troll for tuna, mahi-mahi and blue marlin.',color:'#2F84D8'},
 {id:'amazon',name:'Amazon',ticket:80000,tier:8,by:'plane',blurb:'Flooded forest. Arapaima, piranha and whiskered giants.',color:'#4CAF50'},
 {id:'africa',name:'Africa',ticket:100000,tier:9,by:'plane',blurb:'Lake Victoria and the Zambezi. Nile perch and razor-toothed tigerfish.',color:'#E0A040'},
 {id:'eurasia',name:'Europe and Asia',ticket:100000,tier:10,by:'plane',blurb:'From Spanish rivers to Mongolian taimen and Thai giant carp.',color:'#B08CE0'},
 {id:'australia',name:'Australia',ticket:120000,tier:11,by:'plane',blurb:'Murray cod inland, barramundi and coral trout on the reef.',color:'#F0784A'},
 {id:'arctic',name:'Arctic Ocean',ticket:250000,tier:12,by:'charter',blurb:'The Greenland ice edge. Centuries-old sharks in the dark.',color:'#DDE6EC'},
 {id:'southern',name:'Southern Ocean',ticket:500000,tier:13,by:'charter',blurb:'The Ross Sea. The deepest, coldest water on Earth.',color:'#A0C8F0'}
];

/* ---------- Spots. method: ice | shore | boat | troll | deep. tz: IANA zone used for dawn, day, dusk and night at that spot.
   scene: a palette and backdrop for the pixel scene. lat/lon place the pin on the world map. ---------- */
D.SPOTS=[
 /* Home waters */
 {id:'basslake',region:'home',name:'Bass Lake',method:'shore',tz:'America/New_York',lat:41.2,lon:-75.9,scene:'pond',famous:false,desc:'A quiet lake near home. Bluegill, bass, crappie and catfish.'},
 {id:'farmpond',region:'home',name:'Farm Pond',method:'shore',tz:'America/New_York',lat:40.6,lon:-77.4,scene:'farm',desc:'A muddy farm pond with a dock. Fast bites, small fish, and the odd big catfish.'},
 {id:'walden',region:'home',name:'Walden Pond',method:'shore',tz:'America/New_York',lat:42.44,lon:-71.34,scene:'woods',famous:true,where:'Massachusetts',known:'Thoreau\'s famous pond, stocked with trout',desc:'Clear, deep and quiet. Trout and smallmouth.'},
 {id:'harlemmeer',region:'home',name:'Harlem Meer',method:'shore',tz:'America/New_York',lat:40.80,lon:-73.95,scene:'city',famous:true,where:'Central Park, New York City',known:'Catch-and-release fishing in the middle of the city',desc:'Skyscrapers behind you, carp and bass in front of you.'},
 {id:'lakefork',region:'home',name:'Lake Fork',method:'shore',tz:'America/Chicago',lat:32.83,lon:-95.58,scene:'south',famous:true,where:'Texas',known:'Trophy largemouth bass',desc:'The most famous big-bass lake in Texas.'},
 {id:'guntersville',region:'home',name:'Lake Guntersville',method:'shore',tz:'America/Chicago',lat:34.4,lon:-86.3,scene:'south',famous:true,where:'Alabama',known:'Big bass tournaments',desc:'Grass mats and heavy bass.'},
 {id:'lanier',region:'home',name:'Lake Lanier',method:'shore',tz:'America/New_York',lat:34.25,lon:-83.95,scene:'south',famous:true,where:'Georgia',known:'Striped bass',desc:'Deep clear water. Striped and spotted bass.'},
 {id:'clearlake',region:'home',name:'Clear Lake',method:'shore',tz:'America/Los_Angeles',lat:39.0,lon:-122.8,scene:'west',famous:true,where:'California',known:'Big largemouth bass',desc:'Old, rich water with huge bass and catfish.'},
 {id:'basslakeca',region:'home',name:'Bass Lake (California)',method:'shore',tz:'America/Los_Angeles',lat:37.32,lon:-119.57,scene:'mountain',famous:true,where:'California',known:'Trout and bass near Yosemite',desc:'Pines and granite. Rainbow trout, kokanee and bass.'},
 {id:'bigbear',region:'home',name:'Big Bear Lake',method:'shore',tz:'America/Los_Angeles',lat:34.24,lon:-116.9,scene:'mountain',famous:true,where:'California',known:'Mountain trout',desc:'High in the mountains. Rainbow trout and crappie.'},
 {id:'neuse',region:'home',name:'Neuse River',method:'shore',tz:'America/New_York',lat:35.27,lon:-77.58,scene:'river',famous:true,where:'North Carolina',known:'Spring striped bass runs up from the sound',desc:'A slow, dark coastal river. Stripers, catfish and bass.'},
 {id:'newriver',region:'home',name:'New River',method:'shore',tz:'America/New_York',lat:36.43,lon:-81.42,scene:'river_mountain',famous:true,where:'North Carolina',known:'One of the oldest rivers on Earth, full of smallmouth',desc:'Rocky riffles and deep green pools. Smallmouth and muskie.'},
 {id:'hatteras',region:'home',name:'Cape Hatteras Point',method:'shore',tz:'America/New_York',lat:35.22,lon:-75.53,scene:'beach',famous:true,where:'Outer Banks, North Carolina',known:'Surf fishing for giant red drum, next to the famous striped lighthouse',desc:'Salt water and big surf, free for everyone. Red drum, bluefish, pompano and spot right off the sand.'},
 {id:'davidson',region:'home',name:'Davidson River',method:'shore',tz:'America/New_York',lat:35.28,lon:-82.72,scene:'trout_stream',famous:true,where:'Pisgah National Forest, North Carolina',known:'One of the most famous trout streams in the East, deep in the Blue Ridge',desc:'A clear mountain stream under autumn leaves. Brook, rainbow and brown trout. Bring dry flies.'},
 /* Northwoods */
 {id:'lakeofthewoods',region:'northwoods',name:'Lake of the Woods',method:'ice',tz:'America/Winnipeg',lat:49.3,lon:-94.8,scene:'ice_pines',desc:'Walleye capital of the world. Ice shacks for miles.'},
 {id:'millelacs',region:'northwoods',name:'Mille Lacs',method:'ice',tz:'America/Chicago',lat:46.2,lon:-93.6,scene:'ice_pines',desc:'Giant muskie and walleye under thick ice.'},
 {id:'minnetonka',region:'northwoods',name:'Lake Minnetonka',method:'ice',tz:'America/Chicago',lat:44.93,lon:-93.6,scene:'ice_city',famous:true,where:'Minnesota',known:'Muskie, right outside Minneapolis',desc:'Ice fishing with the city skyline behind you.'},
 {id:'winnebago',region:'northwoods',name:'Lake Winnebago',method:'ice',tz:'America/Chicago',lat:44.0,lon:-88.4,scene:'ice_pines',famous:true,where:'Wisconsin',known:'Lake sturgeon',desc:'Home of the famous sturgeon spearing season.'},
 {id:'devilslake',region:'northwoods',name:'Devils Lake',method:'ice',tz:'America/Chicago',lat:48.05,lon:-98.9,scene:'ice_flat',famous:true,where:'North Dakota',known:'Jumbo perch through the ice',desc:'Flat, windy and full of jumbo perch.'},
 {id:'simcoe',region:'northwoods',name:'Lake Simcoe',method:'ice',tz:'America/Toronto',lat:44.4,lon:-79.35,scene:'ice_pines',famous:true,where:'Ontario, Canada',known:'Ice fishing for perch, whitefish and lake trout',desc:'Canada\'s ice fishing capital.'},
 /* Great Lakes */
 {id:'superior',region:'greatlakes',name:'Lake Superior',method:'ice',tz:'America/Chicago',lat:47.3,lon:-89.5,scene:'ice_cliffs',desc:'The biggest, coldest Great Lake. Lake trout and sturgeon.'},
 {id:'michigan',region:'greatlakes',name:'Lake Michigan',method:'boat',tz:'America/Chicago',lat:43.5,lon:-87.0,scene:'bigwater',desc:'Chinook salmon and smallmouth from a small boat.'},
 /* Mississippi */
 {id:'mississippi',region:'mississippi',name:'Lower Mississippi backwaters',method:'boat',tz:'America/Chicago',lat:33.5,lon:-91.1,scene:'river',desc:'Brown water, cypress knees and catfish the size of people.'},
 /* Everglades */
 {id:'everglades',region:'everglades',name:'Everglades backcountry',method:'boat',tz:'America/New_York',lat:25.4,lon:-80.9,scene:'swamp',desc:'Mangrove tunnels and sawgrass. Snook, tarpon and the Swamp King.'},
 {id:'okeechobee',region:'everglades',name:'Lake Okeechobee',method:'shore',tz:'America/New_York',lat:26.95,lon:-80.8,scene:'swamp',desc:'Florida\'s big lake. Giant bass and peacock bass in the canals.'},
 /* Keys and Gulf */
 {id:'keysflats',region:'keys',name:'Keys flats',method:'boat',tz:'America/New_York',lat:24.7,lon:-81.1,scene:'flats',desc:'Ankle-deep turquoise water. Bonefish, permit and tarpon.'},
 {id:'gulfreefs',region:'keys',name:'Gulf reefs',method:'boat',tz:'America/Chicago',lat:28.0,lon:-88.5,scene:'offshore',desc:'Wrecks and reefs offshore. Snapper, barracuda and goliath grouper.'},
 /* PNW and Alaska */
 {id:'columbia',region:'pnw',name:'Columbia River',method:'shore',tz:'America/Los_Angeles',lat:45.65,lon:-121.9,scene:'river_mountain',desc:'Salmon, steelhead and white sturgeon as long as a canoe.'},
 {id:'kenai',region:'pnw',name:'Kenai River',method:'boat',tz:'America/Anchorage',lat:60.5,lon:-150.9,scene:'river_mountain',desc:'Glacier-blue water and the biggest king salmon on Earth.'},
 {id:'gulfofalaska',region:'pnw',name:'Gulf of Alaska',method:'deep',tz:'America/Anchorage',lat:58.0,lon:-148.0,scene:'coldsea',desc:'Drop a bait 300 feet down for halibut and lingcod.'},
 /* Pacific */
 {id:'kona',region:'pacific',name:'Kona coast',method:'troll',tz:'Pacific/Honolulu',lat:19.6,lon:-156.2,scene:'tropic_sea',desc:'Volcanoes behind you, blue marlin in front of you.'},
 {id:'openpacific',region:'pacific',name:'Open Pacific',method:'troll',tz:'Etc/GMT+11',lat:12.0,lon:-165.0,scene:'open_sea',desc:'No land in sight. Tuna, wahoo and mahi-mahi.'},
 /* Amazon */
 {id:'rionegro',region:'amazon',name:'Rio Negro',method:'boat',tz:'America/Manaus',lat:-1.5,lon:-62.0,scene:'jungle_river',desc:'Black water, pink dolphins and peacock bass.'},
 {id:'floodedforest',region:'amazon',name:'Flooded forest',method:'shore',tz:'America/Manaus',lat:-3.2,lon:-64.5,scene:'jungle',desc:'Fish between the trees for arapaima and redtail catfish.'},
 /* Africa */
 {id:'victoria',region:'africa',name:'Lake Victoria',method:'boat',tz:'Africa/Nairobi',lat:-1.0,lon:33.0,scene:'savanna_lake',desc:'The biggest lake in Africa and its giant Nile perch.'},
 {id:'zambezi',region:'africa',name:'Zambezi River',method:'shore',tz:'Africa/Harare',lat:-17.9,lon:25.8,scene:'savanna_river',desc:'Tigerfish with teeth like a saw, and vundu in the deep holes.'},
 /* Europe and Asia */
 {id:'ebro',region:'eurasia',name:'Ebro River',method:'shore',tz:'Europe/Madrid',lat:41.1,lon:0.5,scene:'europe_river',desc:'Spain\'s river of giant wels catfish and carp.'},
 {id:'lochness',region:'eurasia',name:'Loch Ness',method:'shore',tz:'Europe/London',lat:57.3,lon:-4.45,scene:'loch',famous:true,where:'Scotland',known:'Brown trout, salmon, and a famous legend',desc:'Deep, dark and cold. Something lives down there.'},
 {id:'mongolia',region:'eurasia',name:'Mongolian rivers',method:'shore',tz:'Asia/Ulaanbaatar',lat:49.5,lon:101.5,scene:'steppe_river',desc:'Wild rivers and taimen, the biggest trout on Earth.'},
 {id:'thaipark',region:'eurasia',name:'Thai fishing park',method:'shore',tz:'Asia/Bangkok',lat:13.8,lon:100.4,scene:'thai',desc:'Giant carp and giant catfish right next to the city.'},
 {id:'biwa',region:'eurasia',name:'Lake Biwa',method:'shore',tz:'Asia/Tokyo',lat:35.3,lon:136.1,scene:'japan',famous:true,where:'Japan',known:'A largemouth bass that tied the world record',desc:'Japan\'s biggest lake and its record bass.'},
 /* Australia */
 {id:'murray',region:'australia',name:'Murray River',method:'shore',tz:'Australia/Sydney',lat:-34.2,lon:142.1,scene:'outback_river',desc:'Red gum trees and Murray cod the size of dogs.'},
 {id:'gbr',region:'australia',name:'Great Barrier Reef',method:'boat',tz:'Australia/Brisbane',lat:-18.3,lon:147.7,scene:'reef',desc:'Coral trout, barramundi in the estuaries and giant trevally.'},
 /* Arctic */
 {id:'greenland',region:'arctic',name:'Greenland ice edge',method:'ice',tz:'America/Nuuk',lat:69.2,lon:-51.1,scene:'ice_arctic',desc:'Fish through sea ice for char, cod and halibut under the northern lights.'},
 {id:'arcticdeep',region:'arctic',name:'Arctic deep',method:'deep',tz:'America/Nuuk',lat:72.0,lon:-58.0,scene:'ice_sea',desc:'Hundreds of feet down. Home of The Leviathan.'},
 /* More of the world (Oct 2026) */
 {id:'shannon',region:'eurasia',name:'River Shannon, Ireland',method:'shore',tz:'Europe/Dublin',lat:52.9,lon:-8.3,scene:'europe_river',desc:'The longest river in Ireland. Big pike in the reeds, wild brown trout and shoals of bream.'},
 {id:'danube',region:'eurasia',name:'Danube River, Hungary',method:'shore',tz:'Europe/Budapest',lat:46.9,lon:18.9,scene:'europe_river',desc:'Europe\'s great river. Zander at dusk and wels catfish the size of canoes after dark.'},
 {id:'lofoten',region:'eurasia',name:'Lofoten Islands, Norway',method:'boat',tz:'Europe/Oslo',lat:68.2,lon:14.5,scene:'coldsea',desc:'Arctic fjords under the midnight sun. Giant cod (skrei) and hard-fighting saithe.'},
 {id:'baikal',region:'eurasia',name:'Lake Baikal, Russia',method:'ice',tz:'Asia/Irkutsk',lat:53.5,lon:108,scene:'ice_pines',desc:'The deepest lake on Earth, frozen clear as glass. Omul found nowhere else, grayling and the odd taimen.'},
 {id:'kaveri',region:'eurasia',name:'Kaveri River, India',method:'shore',tz:'Asia/Kolkata',lat:12.3,lon:77.2,scene:'jungle_river',desc:'Rocky jungle pools in southern India. Home of the legendary golden mahseer.'},
 {id:'tokyobay',region:'eurasia',name:'Tokyo Bay, Japan',method:'boat',tz:'Asia/Tokyo',lat:35.5,lon:139.8,scene:'japan',desc:'City lights on the water. Sea bass (suzuki) at night and red sea bream by day.'},
 {id:'congo',region:'africa',name:'Congo River, DR Congo',method:'boat',tz:'Africa/Kinshasa',lat:-4.3,lon:15.3,scene:'jungle_river',desc:'The deepest river in the world, and home of the goliath tigerfish: teeth like a dog\'s.'},
 {id:'nasser',region:'africa',name:'Lake Nasser, Egypt',method:'shore',tz:'Africa/Cairo',lat:22.8,lon:32.5,scene:'savanna_lake',desc:'A desert lake on the Nile, near Abu Simbel. Monster Nile perch hunt along the rocky shores.'},
 {id:'mariana',region:'pacific',name:'Mariana Trench',method:'deep',tz:'Pacific/Guam',lat:11.35,lon:142.2,scene:'open_sea',desc:'The deepest place in the ocean. Something enormous is said to live down there.'},
 /* Even more real spots (Nov 2026) */
 {id:'santeecooper',region:'home',name:'Santee Cooper Lakes',method:'shore',tz:'America/New_York',lat:33.45,lon:-80.15,scene:'south',famous:true,where:'South Carolina',known:'Giant blue catfish and landlocked striped bass',desc:'Two huge lakes full of flooded cypress trees. Blue cats, stripers, bass and crappie.'},
 {id:'toledobend',region:'home',name:'Toledo Bend Reservoir',method:'shore',tz:'America/Chicago',lat:31.4,lon:-93.7,scene:'south',famous:true,where:'Texas and Louisiana',known:'One of the best big-bass lakes in America',desc:'Miles of standing timber on the Texas-Louisiana line. Big largemouth and slab crappie.'},
 {id:'champlain',region:'northwoods',name:'Lake Champlain',method:'ice',tz:'America/New_York',lat:44.5,lon:-73.3,scene:'ice_pines',famous:true,where:'Vermont and New York',known:'Ice fishing for perch, pike and lake trout',desc:'A long, deep lake between the Green Mountains and the Adirondacks. Perch, pike and lake trout under the ice.'},
 {id:'erie',region:'greatlakes',name:'Lake Erie, Port Clinton',method:'boat',tz:'America/New_York',lat:41.6,lon:-82.9,scene:'bigwater',famous:true,where:'Ohio',known:'The Walleye Capital of the World',desc:'The shallow western basin of Lake Erie. Walleye by the boatload, jumbo perch and smallmouth around the islands.'},
 {id:'salmonriver',region:'greatlakes',name:'Salmon River, Pulaski',method:'shore',tz:'America/New_York',lat:43.57,lon:-76.13,scene:'river',famous:true,where:'New York, on Lake Ontario',known:'Fall runs of king salmon and steelhead',desc:'Every fall, king and coho salmon from Lake Ontario crowd up this river, with steelhead right behind them.'},
 {id:'thousandislands',region:'greatlakes',name:'Thousand Islands, St. Lawrence River',method:'boat',tz:'America/New_York',lat:44.3,lon:-76.0,scene:'bigwater',famous:true,where:'New York and Ontario',known:'Giant muskies among more than a thousand islands',desc:'Clear, fast water between hundreds of rocky islands. Smallmouth, pike and huge muskies.'},
 {id:'kentuckylake',region:'mississippi',name:'Kentucky Lake',method:'boat',tz:'America/Chicago',lat:36.6,lon:-88.05,scene:'river',famous:true,where:'Kentucky and Tennessee',known:'The Crappie Capital of the World',desc:'A giant lake on the Tennessee River. Crappie on every brush pile, plus bass and big catfish.'},
 {id:'atchafalaya',region:'mississippi',name:'Atchafalaya Basin',method:'boat',tz:'America/Chicago',lat:30.3,lon:-91.7,scene:'swamp',famous:true,where:'Louisiana',known:'The largest river swamp in the United States',desc:'Cypress swamp and bayous off the Mississippi. Bass, bowfin, gar, catfish and crappie.'},
 {id:'islamorada',region:'keys',name:'Islamorada',method:'boat',tz:'America/New_York',lat:24.92,lon:-80.63,scene:'flats',famous:true,where:'Florida Keys',known:'The Sportfishing Capital of the World',desc:'Shallow flats on one side, the reef on the other. Bonefish, tarpon, permit and barracuda.'},
 {id:'bocagrande',region:'keys',name:'Boca Grande Pass',method:'boat',tz:'America/New_York',lat:26.72,lon:-82.26,scene:'flats',famous:true,where:'Gulf coast of Florida',known:'The Tarpon Capital of the World',desc:'A deep pass where thousands of tarpon gather every spring and summer. Snook, redfish and sharks too.'},
 {id:'homer',region:'pnw',name:'Homer, Alaska',method:'boat',tz:'America/Anchorage',lat:59.6,lon:-151.5,scene:'coldsea',famous:true,where:'Kachemak Bay, Alaska',known:'The Halibut Fishing Capital of the World',desc:'Snowy volcanoes over Kachemak Bay. Barn-door halibut, lingcod, rockfish and salmon.'},
 {id:'fraser',region:'pnw',name:'Fraser River',method:'shore',tz:'America/Vancouver',lat:49.2,lon:-121.9,scene:'river_mountain',famous:true,where:'British Columbia, Canada',known:'White sturgeon over 1,000 pounds',desc:'A huge glacier-gray river. Ancient white sturgeon, salmon and steelhead.'},
 {id:'cabo',region:'pacific',name:'Cabo San Lucas',method:'troll',tz:'America/Mazatlan',lat:22.7,lon:-109.9,scene:'tropic_sea',famous:true,where:'Baja California, Mexico',known:'The Marlin Capital of the World',desc:'Desert cliffs where the Sea of Cortez meets the Pacific. Marlin, tuna, mahi-mahi and wahoo. Bring a sportfisher.'},
 {id:'tay',region:'eurasia',name:'River Tay, Scotland',method:'shore',tz:'Europe/London',lat:56.5,lon:-3.45,scene:'europe_river',famous:true,where:'Perthshire, Scotland',known:'Home of the British record salmon: 64 lb, caught in 1922',desc:'Scotland\'s longest river. Atlantic salmon, brown trout and grayling.'},
 {id:'kariba',region:'africa',name:'Lake Kariba',method:'boat',tz:'Africa/Harare',lat:-16.9,lon:28.2,scene:'savanna_lake',famous:true,where:'Zimbabwe and Zambia',known:'Tigerfish, the fiercest fish in Africa',desc:'A giant lake on the Zambezi with drowned trees and elephants on the shore. Tigerfish, vundu and bream.'},
 {id:'maryriver',region:'australia',name:'Mary River',method:'shore',tz:'Australia/Darwin',lat:-12.9,lon:131.65,scene:'outback_river',famous:true,where:'Northern Territory',known:'Wild barramundi among the crocodiles',desc:'Billabongs and floodplains in the Top End. Big wild barramundi. Watch out for crocs.'},
 /* Southern */
 {id:'rosssea',region:'southern',name:'Ross Sea, Antarctica',method:'deep',tz:'Antarctica/McMurdo',lat:-75.0,lon:175.0,scene:'antarctic',desc:'The end of the world. Toothfish from the black water.'}
];

/* ---------- Baits. Bought once, used forever, except hard lures (uses>0): those are bought one at a time,
   last `uses` casts each, and can snag (chance `snag` per cast) and be lost. tau = minutes until the size cap is nearly reached,
   capMax = fraction of a species' top weight this bait can reach, biteMean = average wait in minutes. ---------- */
D.BAITS=[
 {id:'worm',name:'Worms',price:0,tau:10,capMax:0.35,minBite:0.15,biteMean:1,rate:'HIGH',water:'fresh',desc:'Lots of bites, tiny fish',timing:'Bites come fast, about once a minute. Only small fish though.'},
 {id:'minnow',name:'Minnows',price:60,tau:150,capMax:1,minBite:8,biteMean:15,rate:'OK',water:'fresh',desc:'Bass, walleye, trout',timing:'A bite every 20 minutes or so. Later bites bring bigger fish.'},
 {id:'crank',play:'crank',name:'Crankbaits',price:8,uses:25,snag:0.08,tau:90,capMax:0.65,minBite:2,biteMean:8,rate:'HIGH',water:'fresh',desc:'Bass, pike and other hunters. Takes skill',timing:'You fish it yourself: hold to reel at the right speed and tap when a fish strikes. Fast action while you play, nothing while you are away.'},
 {id:'jig',play:'jig',name:'Jigs',price:5,uses:30,snag:0.12,tau:80,capMax:1,minBite:8,biteMean:30,rate:'OK',water:'fresh',desc:'Walleye, smallmouth, lake trout. Takes skill',timing:'You fish it yourself: tap to hop it off the bottom, fish hit it on the way down. Bigger fish than minnows. Great through the ice.'},
 {id:'jerk',play:'jerk',name:'Jerkbaits',price:10,uses:20,snag:0.07,tau:50,capMax:1,minBite:6,biteMean:25,rate:'OK',water:'fresh',desc:'Big bass, pike, walleye and trout. Better fish than jigs. Takes skill',timing:'You fish it yourself: twitch it twice, then pause. Fish smash it on the pause. Bigger fish than jigs, and they fight.'},
 {id:'fly',play:'fly',name:'Dry flies',price:150,tau:60,capMax:0.9,minBite:1,biteMean:20,rate:'OK',water:'fresh',desc:'Trout on mountain streams. Relaxing, takes a light touch',timing:'You fish it yourself: let the fly drift down the current, MEND when the line starts to drag, and SET gently when a trout sips it.'},
 /* More hard lures (Nov 2026). play = which way you fish it (see lure.js). Topwater lures: when a fish blows up on it, WAIT, then set the hook. */
 {id:'popper',play:'top',name:'Poppers',price:9,uses:25,snag:0.02,tau:60,capMax:0.6,minBite:10,biteMean:20,rate:'HIGH',water:'fresh',desc:'Topwater! Bass, peacock bass and snakeheads. Takes skill',timing:'You fish it yourself: pop it, let the rings settle, pop again. When a fish explodes on it, wait a heartbeat before you set the hook.'},
 {id:'walker',play:'walk',name:'Walking stickbaits',price:12,uses:25,snag:0.02,tau:50,capMax:0.65,minBite:30,biteMean:40,rate:'OK',water:'fresh',desc:'Topwater for big fish: stripers, pike, muskie, taimen. Takes skill',timing:'You fish it yourself: tap in a steady rhythm to walk it side to side on the surface. Big fish blow up on it.'},
 {id:'frog',play:'top',name:'Hollow-body frogs',price:10,uses:20,snag:0.01,tau:50,capMax:1,minBite:15,biteMean:25,rate:'OK',water:'fresh',desc:'Topwater through the weeds. Big bass, snakeheads and bowfin',timing:'You fish it yourself: hop it across the lily pads with a pause between hops. Almost never snags.'},
 {id:'buzz',play:'buzz',name:'Buzzbaits',price:7,uses:30,snag:0.03,tau:70,capMax:0.8,minBite:12,biteMean:15,rate:'HIGH',water:'fresh',desc:'Loud topwater. Bass and pike. Takes skill',timing:'You fish it yourself: hold to reel FAST so it gurgles across the top. Too slow and it sinks.'},
 {id:'spinnerbait',play:'crank',name:'Spinnerbaits',price:7,uses:30,snag:0.04,tau:80,capMax:0.75,minBite:10,biteMean:15,rate:'HIGH',water:'fresh',desc:'Flashy blades. Bass, pike, golden perch and Murray cod',timing:'You fish it yourself: hold to reel at a steady speed. Snags less than a crankbait.'},
 {id:'spinner',play:'crank',name:'Inline spinners',price:4,uses:20,snag:0.10,tau:60,capMax:0.6,minBite:5,biteMean:15,rate:'VERY HIGH',water:'fresh',desc:'Trout, salmon, perch and grayling. Fast action',timing:'You fish it yourself: hold to reel at a steady speed. Lots of quick bites from smaller fish.'},
 {id:'plastic',play:'jig',name:'Soft plastic worms',price:3,uses:15,snag:0.03,tau:70,capMax:0.85,minBite:10,biteMean:20,rate:'OK',water:'fresh',desc:'The classic bass bait. Cheap, but they tear',timing:'You fish it yourself like a jig: tap to hop it, fish hit it on the fall. Rigged weedless, so it rarely snags.'},
 {id:'swimbait',play:'crank',name:'Big swimbaits',price:30,uses:30,snag:0.05,tau:40,capMax:0.6,minBite:45,biteMean:60,rate:'LOW',water:'fresh',desc:'Giant lure, giant fish. Trophy bass, muskie, Murray cod',timing:'You fish it yourself: hold to reel slow and steady. Fewer bites, but they are big.'},
 {id:'spoon',play:'jig',name:'Jigging spoons',price:5,uses:30,snag:0.08,tau:80,capMax:0.9,minBite:10,biteMean:30,rate:'OK',water:'fresh',desc:'Flashy metal. Lake trout, pike, perch and char. Works through the ice',timing:'You fish it yourself: tap to lift it, it flutters back down and fish hit it on the fall.'},
 {id:'bucktail',play:'jig',name:'Bucktail jigs',price:12,uses:25,snag:0.10,tau:80,capMax:1,minBite:10,biteMean:25,rate:'OK',water:'salt',desc:'Saltwater jig. Flounder, stripers, cod, lingcod and snapper',timing:'You fish it yourself: hop it off the bottom, fish hit it on the fall.'},
 {id:'saltpopper',play:'top',name:'Saltwater poppers',price:60,uses:20,snag:0.01,tau:40,capMax:0.8,minBite:45,biteMean:60,rate:'LOW',water:'salt',desc:'Big topwater for giant trevally, barracuda and barramundi',timing:'You fish it yourself: chug it, let the splash settle, chug again. Wait a heartbeat when a fish crashes it.'},
 {id:'paddletail',play:'crank',name:'Paddle tails',price:10,uses:15,snag:0.04,tau:60,capMax:0.85,minBite:20,biteMean:25,rate:'OK',water:'salt',desc:'Soft swimbait for snook, redfish, barramundi and flounder',timing:'You fish it yourself: hold to reel at a steady speed. Soft, so it tears after a few fish.'},
 {id:'cut',name:'Cut bait',price:400,tau:360,capMax:1,minBite:5,biteMean:120,rate:'LOW',water:'fresh',desc:'Catfish and bottom feeders',timing:'A bite every 2 hours or so. Later bites bring bigger fish.'},
 {id:'sucker',name:'Suckers',price:1500,tau:720,capMax:1,minBite:10,biteMean:360,rate:'VERY LOW',water:'fresh',desc:'Rare bites, giant fish',timing:'A bite every 6 hours or so. Giants only bite late.'},
 {id:'shrimp',name:'Live shrimp',price:4000,tau:60,capMax:0.6,minBite:3,biteMean:12,rate:'HIGH',water:'salt',desc:'Fast saltwater action',timing:'Steady bites every 15 minutes. Inshore fish, medium size.'},
 {id:'squid',name:'Squid',price:12000,tau:300,capMax:1,minBite:10,biteMean:90,rate:'OK',water:'salt',desc:'Reef and bottom fish',timing:'A bite every hour or two. Snapper, grouper, cod and halibut.'},
 {id:'mullet',name:'Live mullet',price:30000,tau:600,capMax:1,minBite:15,biteMean:240,rate:'LOW',water:'salt',desc:'Big inshore predators',timing:'A bite every 4 hours. Tarpon, snook, barracuda and giants.'},
 {id:'lure',name:'Trolling lures',price:50000,fixed:true,tau:240,capMax:1,minBite:10,biteMean:60,rate:'OK',water:'troll',desc:'Tuna, marlin, mahi-mahi',timing:'A strike every hour or so while the boat trolls. The longer the troll, the bigger the fish.'},
 {id:'deepbait',name:'Deep-drop rig',price:200000,tau:900,capMax:1,minBite:20,biteMean:480,rate:'VERY LOW',water:'deep',desc:'Bottom monsters',timing:'A bite every 8 hours. The things that live in the dark are enormous.'}
];
/* Which baits each method can use. */
D.METHOD_BAITS={ice:['worm','minnow','jig','spoon','cut','sucker'],shore:['worm','minnow','crank','jig','jerk','fly','popper','walker','frog','buzz','spinnerbait','spinner','plastic','swimbait','spoon','bucktail','saltpopper','paddletail','cut','sucker','shrimp','mullet'],boat:['worm','minnow','crank','jig','jerk','fly','popper','walker','frog','buzz','spinnerbait','spinner','plastic','swimbait','spoon','bucktail','saltpopper','paddletail','cut','sucker','shrimp','squid','mullet'],troll:['worm','minnow','cut','shrimp','squid','lure'],deep:['worm','minnow','cut','sucker','shrimp','squid','deepbait']};
D.METHOD_NAME={ice:'Ice hole',shore:'Shore',boat:'Small boat',troll:'Ocean trolling',deep:'Deep drop'};
/* Gear needed to fish each method. */
D.METHOD_GEAR={ice:null,shore:null,boat:null,troll:null,deep:'deeprig'};
/* Open-water spots you can fish without the big gear. Without it you fish plain bait over the side and only small sea fish bite. */
D.OPEN_WATER={troll:1,deep:1};
/* Baits that only work with special gear. */
D.BAIT_GEAR={deepbait:'deeprig'};
D.BAIT_BOAT={lure:5};
D.CREW_BONUS=0.9; D.CREW_MAX=3;
/* What kind of water each spot is, and which boat level you need to fish it. */
var SALT={islamorada:1,bocagrande:1,homer:1,lofoten:1,tokyobay:1,hatteras:1,everglades:1,keysflats:1,gulfreefs:1,gbr:1}, WATER_OF={cabo:'troll',mariana:'deep',kona:'troll',openpacific:'troll',gulfofalaska:'deep',arcticdeep:'deep',rosssea:'deep',greenland:'polar'};
D.SPOTS.forEach(function(s){ s.water=WATER_OF[s.id]||(SALT[s.id]?'salt':'fresh'); s.need=s.method==='boat'?(s.water==='salt'?2:1):s.method==='troll'?5:0; });

/* ---------- Activity by time of day. Dawn and dusk double the trophy chance for every fish. ---------- */
D.ACT_PROFILES={
 panfish:{dawn:1.3,day:1.4,dusk:1.1,night:0.3},
 bass:{dawn:2,day:0.8,dusk:2,night:0.6},
 lowlight:{dawn:1.5,day:0.4,dusk:2.5,night:2.2},
 day:{dawn:1.2,day:1.8,dusk:0.8,night:0.3},
 night:{dawn:0.8,day:0.3,dusk:1.3,night:3},
 trout:{dawn:1.8,day:1.2,dusk:1.2,night:0.4},
 any:{dawn:1.2,day:1,dusk:1.2,night:0.9},
 deep:{dawn:1,day:1,dusk:1,night:1.2}
};
D.PERIOD_NAME={dawn:'Dawn',day:'Day',dusk:'Dusk',night:'Night'};
D.periodOf=function(h){ if(h==null) return null; h=((h%24)+24)%24; return h>=5&&h<8?'dawn':h>=8&&h<17?'day':h>=17&&h<20?'dusk':'night'; };

/* ---------- Species. min/max in pounds, k turns pounds into inches, rate is dollars per pound.
   spots: how common the fish is at each spot. baits: how much it likes each bait. minWait: minutes before it can bite. ---------- */
/* Fish are worth 40% less than they used to be (cheaper gear and the rod and reel shop). */
D.VALUE_MULT=0.60;
var S=[];
function sp(o){ if(o.rate>0) o.rate=Math.max(1,Math.round(o.rate*D.VALUE_MULT)); S.push(o); return o; }
/* freshwater, North America */
sp({id:'bluegill',name:'Bluegill',min:0.1,max:2.5,k:11,rate:27,act:'panfish',look:'bluegill',minWait:0,maxWait:120,baits:{worm:4,minnow:0.15,fly:1.5},spots:{basslake:5,farmpond:6,harlemmeer:3,lakefork:2,guntersville:2,clearlake:2,okeechobee:2,bigbear:1,neuse:3,newriver:2}});
sp({id:'pumpkinseed',name:'Pumpkinseed',min:0.1,max:1.5,k:10.5,rate:30,act:'panfish',look:'pumpkinseed',minWait:0,maxWait:120,baits:{worm:3},spots:{basslake:3,farmpond:3,walden:3,harlemmeer:2}});
sp({id:'perch',name:'Yellow perch',min:0.2,max:3,k:12,rate:24,act:'panfish',look:'perch',minWait:0,maxWait:240,baits:{worm:4,minnow:0.4,cut:0.3,jig:0.8},spots:{shannon:3,baikal:3,basslake:3,walden:1,lakeofthewoods:3,millelacs:3,minnetonka:3,devilslake:8,simcoe:6,winnebago:2,superior:1}});
sp({id:'crappie',name:'Black crappie',min:0.3,max:4.5,k:12.5,rate:21,act:'lowlight',look:'crappie',minWait:1,maxWait:480,baits:{worm:2.5,minnow:1,jig:1.5},spots:{basslake:3,farmpond:2,lakefork:3,guntersville:2,bigbear:3,okeechobee:4,clearlake:3,minnetonka:2,neuse:2}});
sp({id:'largemouth',name:'Largemouth bass',min:0.5,max:22,k:11.6,rate:18,act:'bass',look:'largemouth',minWait:15,maxWait:900,baits:{jerk:5,minnow:4,cut:0.5,sucker:0.5,crank:5,jig:3},spots:{basslake:4,farmpond:2,harlemmeer:3,lakefork:8,guntersville:7,lanier:2,clearlake:7,basslakeca:2,okeechobee:6,everglades:2,biwa:5,minnetonka:3,neuse:4}});
sp({id:'smallmouth',name:'Smallmouth bass',min:0.5,max:11,k:12,rate:21,act:'day',look:'smallmouth',minWait:20,maxWait:1200,baits:{jerk:5,minnow:3,cut:0.5,sucker:0.3,crank:4,jig:5,fly:1},spots:{basslake:1,walden:4,lanier:1,simcoe:2,superior:2,michigan:5,millelacs:3,newriver:8}});
sp({id:'spotted',name:'Spotted bass',min:0.5,max:10,k:11.8,rate:21,act:'day',look:'spotted',minWait:15,maxWait:900,baits:{jerk:4,minnow:4,cut:0.3,crank:5,jig:3},spots:{lanier:6,guntersville:2}});
sp({id:'striper',name:'Striped bass',min:2,max:70,k:13.5,rate:8,act:'lowlight',look:'striper',minWait:40,maxWait:0,baits:{jerk:3,minnow:3,cut:2,sucker:3,crank:2,jig:3},spots:{lanier:4,harlemmeer:0.5,columbia:1,neuse:5,hatteras:1.5}});
sp({id:'carp',name:'Common carp',min:2,max:60,k:13,rate:6,act:'day',look:'carp',minWait:20,maxWait:0,baits:{worm:2,cut:3},spots:{danube:4,harlemmeer:6,farmpond:2,clearlake:2,ebro:3,biwa:2,thaipark:1,neuse:1.5,newriver:0.4}});
sp({id:'channel',name:'Channel catfish',min:1,max:50,k:14.4,rate:9,act:'night',look:'channel',minWait:30,maxWait:0,baits:{minnow:0.5,cut:6,sucker:1},spots:{basslake:2,farmpond:4,lakefork:2,clearlake:4,mississippi:3,okeechobee:2,neuse:4,newriver:2}});
sp({id:'bluecat',name:'Blue catfish',min:5,max:140,k:14,rate:24,act:'night',look:'bluecat',minWait:120,maxWait:0,baits:{cut:5,sucker:4},spots:{mississippi:5,lakefork:1,neuse:3}});
sp({id:'flathead',name:'Flathead catfish',min:5,max:120,k:14.5,rate:24,act:'night',look:'flathead',minWait:180,maxWait:0,baits:{cut:2,sucker:5},spots:{mississippi:5,guntersville:1,neuse:2}});
sp({id:'walleye',name:'Walleye',min:1,max:22,k:14,rate:28,act:'lowlight',look:'walleye',minWait:30,maxWait:1500,baits:{jerk:5,minnow:5,cut:1,sucker:0.5,crank:2,jig:6},spots:{lakeofthewoods:8,millelacs:6,devilslake:4,minnetonka:3,winnebago:4,simcoe:1,newriver:1.5}});
sp({id:'pike',name:'Northern pike',min:2,max:50,k:15.8,rate:17,act:'day',look:'pike',minWait:60,maxWait:0,baits:{jerk:6,minnow:4,cut:0.5,sucker:3,crank:5},spots:{shannon:5,danube:2,baikal:2,lakeofthewoods:4,millelacs:3,devilslake:3,minnetonka:3,simcoe:2,superior:1,winnebago:1}});
sp({id:'muskie',name:'Muskellunge',min:8,max:65,k:16.2,rate:28,act:'bass',look:'muskie',minWait:240,maxWait:0,baits:{jerk:3,sucker:6,crank:1.5},spots:{millelacs:4,minnetonka:5,lakeofthewoods:2,simcoe:0.5,newriver:2}});
sp({id:'cisco',name:'Cisco',min:0.3,max:6,k:12,rate:17,act:'trout',look:'cisco',minWait:1,maxWait:300,baits:{worm:3,minnow:1,jig:0.3},spots:{lakeofthewoods:3,millelacs:2,simcoe:2,superior:3}});
sp({id:'whitefish',name:'Lake whitefish',min:1,max:14,k:12.5,rate:20,act:'trout',look:'whitefish',minWait:20,maxWait:0,baits:{worm:1.5,minnow:3,jig:0.5},spots:{simcoe:5,superior:3,winnebago:2,greenland:1}});
sp({id:'laketrout',name:'Lake trout',min:2,max:70,k:14.4,rate:24,act:'trout',look:'laketrout',minWait:120,maxWait:0,baits:{jerk:2,minnow:2,cut:3,sucker:2,jig:4},spots:{superior:7,simcoe:3,michigan:2,greenland:0.5}});
sp({id:'burbot',name:'Burbot',min:1,max:22,k:16,rate:18,act:'night',look:'burbot',minWait:60,maxWait:0,baits:{minnow:2,cut:5,sucker:3,jig:3},spots:{superior:4,lakeofthewoods:2,devilslake:1}});
sp({id:'chinook',name:'Chinook salmon',min:5,max:95,k:13.5,rate:52,act:'trout',look:'chinook',minWait:120,maxWait:0,baits:{minnow:3,cut:4,sucker:1},spots:{michigan:6,columbia:5,kenai:8}});
sp({id:'coho',name:'Coho salmon',min:3,max:30,k:13.6,rate:47,act:'trout',look:'coho',minWait:40,maxWait:0,baits:{jerk:2,minnow:4,cut:2,crank:2},spots:{michigan:4,columbia:3,kenai:5}});
sp({id:'steelhead',name:'Steelhead',min:3,max:40,k:13.8,rate:57,act:'trout',look:'steelhead',minWait:60,maxWait:0,baits:{jerk:2,minnow:4,cut:2,crank:1},spots:{columbia:6,kenai:2,michigan:1}});
sp({id:'rainbow',name:'Rainbow trout',min:0.5,max:25,k:13,rate:18,act:'trout',look:'rainbow',minWait:15,maxWait:0,baits:{jerk:2,minnow:4,cut:0.3,crank:2,fly:6,worm:1.5},spots:{walden:5,basslakeca:5,bigbear:7,newriver:0.4,davidson:6}});
sp({id:'brown',name:'Brown trout',min:1,max:40,k:13.4,rate:24,act:'lowlight',look:'brown',minWait:30,maxWait:0,baits:{jerk:3,minnow:4,cut:0.5,crank:2,fly:3,worm:0.5},spots:{shannon:4,walden:2,lochness:6,bigbear:1,davidson:3}});
sp({id:'brook',name:'Brook trout',min:0.2,max:14.5,k:13,rate:34,act:'trout',look:'brook',minWait:5,maxWait:0,baits:{fly:7,worm:3,minnow:2,crank:1},spots:{davidson:5,walden:0.5}});
sp({id:'chub',name:'Creek chub',min:0.05,max:1.2,k:12,rate:20,act:'day',look:'chub',minWait:0,maxWait:120,baits:{worm:5,fly:1.5,minnow:0.5},spots:{davidson:4,newriver:1}});
sp({id:'kokanee',name:'Kokanee salmon',min:0.5,max:6,k:12.7,rate:15,act:'day',look:'kokanee',minWait:2,maxWait:360,baits:{worm:3,minnow:1},spots:{basslakeca:4}});
sp({id:'lakesturgeon',name:'Lake sturgeon',min:20,max:240,k:16.3,rate:24,act:'night',look:'sturgeon',minWait:600,maxWait:0,baits:{cut:1.5,sucker:3},spots:{winnebago:5,superior:3,lakeofthewoods:1}});
sp({id:'whitesturgeon',name:'White sturgeon',min:30,max:1100,k:16,rate:36,act:'night',look:'sturgeon',minWait:720,maxWait:0,baits:{cut:2,sucker:4},spots:{columbia:4}});
sp({id:'gar',name:'Alligator gar',min:20,max:300,k:17,rate:30,act:'day',look:'gar',minWait:300,maxWait:0,baits:{cut:4,sucker:3},spots:{mississippi:4}});
/* surf fishing, Cape Hatteras (free salt water in Home waters) */
sp({id:'reddrum',name:'Red drum',min:2,max:94,k:13.4,rate:14,act:'lowlight',look:'reddrum',minWait:30,maxWait:0,baits:{worm:0.4,minnow:1,cut:5,shrimp:3,mullet:4},spots:{hatteras:4}});
sp({id:'bluefish',name:'Bluefish',min:1,max:31,k:14,rate:15,act:'day',look:'bluefish',minWait:10,maxWait:0,baits:{jerk:2,worm:0.5,minnow:3,cut:5,crank:2,shrimp:1,mullet:2},spots:{hatteras:5}});
sp({id:'spot',name:'Spot',min:0.1,max:1.3,k:11.5,rate:30,act:'panfish',look:'spot',minWait:0,maxWait:120,baits:{worm:6,shrimp:3,cut:0.5},spots:{hatteras:6}});
sp({id:'croaker',name:'Atlantic croaker',min:0.2,max:5,k:12,rate:22,act:'any',look:'croaker',minWait:0,maxWait:240,baits:{worm:5,shrimp:3,cut:1},spots:{hatteras:5}});
sp({id:'pompano',name:'Florida pompano',min:0.5,max:8,k:11,rate:45,act:'day',look:'pompano',minWait:10,maxWait:0,baits:{worm:3,shrimp:4},spots:{hatteras:3}});
sp({id:'flounder',name:'Southern flounder',min:1,max:20,k:13,rate:22,act:'lowlight',look:'flounder',minWait:20,maxWait:0,baits:{minnow:4,shrimp:2,cut:1,jig:1},spots:{hatteras:3}});
sp({id:'spanish',name:'Spanish mackerel',min:1,max:13,k:15,rate:25,act:'day',look:'spanish',minWait:10,maxWait:0,baits:{jerk:2,minnow:2,crank:3,shrimp:1,cut:1},spots:{hatteras:3}});
sp({id:'drum',name:'Freshwater drum',min:2,max:50,k:13,rate:17,act:'any',look:'drum',minWait:20,maxWait:0,baits:{cut:4,minnow:1,jig:2},spots:{mississippi:5,winnebago:2}});
sp({id:'bowfin',name:'Bowfin',min:2,max:20,k:14.5,rate:8,act:'day',look:'bowfin',minWait:30,maxWait:0,baits:{minnow:2,cut:4,crank:1},spots:{everglades:3,okeechobee:3,mississippi:1,neuse:1.5}});
sp({id:'floridagar',name:'Florida gar',min:2,max:20,k:17,rate:9,act:'day',look:'floridagar',minWait:30,maxWait:0,baits:{minnow:3,cut:3,crank:1},spots:{everglades:4,okeechobee:3}});
sp({id:'peacock',name:'Peacock bass',min:1,max:28,k:12,rate:45,act:'day',look:'peacock',minWait:20,maxWait:900,baits:{jerk:5,minnow:5,cut:0.5,crank:6},spots:{okeechobee:5,everglades:3,rionegro:8,floodedforest:4}});
/* salt and brackish */
sp({id:'snook',name:'Snook',min:3,max:55,k:14.5,rate:40,act:'lowlight',look:'snook',minWait:40,maxWait:0,baits:{shrimp:4,mullet:5,minnow:1},spots:{everglades:6,okeechobee:1,keysflats:2}});
sp({id:'tarpon',name:'Tarpon',min:20,max:280,k:14.5,rate:0,protected:true,act:'lowlight',look:'tarpon',minWait:240,maxWait:0,baits:{mullet:5,shrimp:0.5},spots:{everglades:3,keysflats:5}});
sp({id:'bonefish',name:'Bonefish',min:2,max:18,k:13.5,rate:70,act:'day',look:'bonefish',minWait:20,maxWait:600,baits:{shrimp:6},spots:{keysflats:8}});
sp({id:'permit',name:'Permit',min:5,max:55,k:12,rate:85,act:'day',look:'permit',minWait:25,maxWait:0,baits:{shrimp:3},spots:{keysflats:7}});
sp({id:'barracuda',name:'Great barracuda',min:5,max:85,k:16,rate:36,act:'day',look:'barracuda',minWait:60,maxWait:0,baits:{mullet:5,squid:1,shrimp:0.5},spots:{gulfreefs:4,keysflats:3,kona:1}});
sp({id:'snapper',name:'Red snapper',min:2,max:50,k:12.8,rate:54,act:'any',look:'snapper',minWait:30,maxWait:0,baits:{squid:6,shrimp:3,mullet:1},spots:{gulfreefs:8}});
sp({id:'goliath',name:'Goliath grouper',min:50,max:700,k:12.5,rate:0,protected:true,act:'any',look:'goliath',minWait:360,maxWait:0,baits:{mullet:4,squid:2},spots:{gulfreefs:3}});
sp({id:'halibut',name:'Pacific halibut',min:10,max:500,k:13.5,rate:78,act:'deep',look:'halibut',minWait:240,maxWait:0,baits:{squid:5,deepbait:5},spots:{gulfofalaska:7}});
sp({id:'lingcod',name:'Lingcod',min:5,max:80,k:14,rate:91,act:'deep',look:'lingcod',minWait:60,maxWait:0,baits:{squid:6,deepbait:2},spots:{gulfofalaska:6}});
sp({id:'yellowfin',name:'Yellowfin tuna',min:20,max:400,k:12.6,rate:60,act:'day',look:'yellowfin',minWait:60,maxWait:0,baits:{lure:6},spots:{openpacific:7,kona:4}});
sp({id:'bluefin',name:'Pacific bluefin tuna',min:50,max:1000,k:12.5,rate:90,act:'day',look:'bluefin',minWait:90,maxWait:0,baits:{lure:3},spots:{openpacific:7}});
sp({id:'marlin',name:'Blue marlin',min:150,max:1800,k:14,rate:80,act:'day',look:'marlin',minWait:90,maxWait:0,baits:{lure:3},spots:{kona:12,openpacific:6}});
sp({id:'mahi',name:'Mahi-mahi',min:5,max:85,k:13.5,rate:55,act:'day',look:'mahi',minWait:15,maxWait:600,baits:{lure:8},spots:{kona:7,openpacific:6}});
sp({id:'wahoo',name:'Wahoo',min:10,max:180,k:15.5,rate:65,act:'day',look:'wahoo',minWait:40,maxWait:0,baits:{lure:4},spots:{openpacific:4,kona:2}});
sp({id:'gt',name:'Giant trevally',min:10,max:180,k:12.5,rate:74,act:'day',look:'gt',minWait:60,maxWait:0,baits:{mullet:4,lure:2,squid:1},spots:{kona:2,gbr:6}});
/* Amazon */
sp({id:'arapaima',name:'Arapaima',min:20,max:480,k:15.5,rate:260,act:'night',look:'arapaima',minWait:360,maxWait:0,baits:{cut:3,sucker:5},spots:{floodedforest:5,rionegro:2}});
sp({id:'piranha',name:'Red-bellied piranha',min:0.5,max:8,k:11,rate:130,act:'day',look:'piranha',minWait:2,maxWait:300,baits:{cut:6,worm:2,minnow:2},spots:{floodedforest:6,rionegro:5}});
sp({id:'redtail',name:'Redtail catfish',min:10,max:130,k:13.8,rate:185,act:'night',look:'redtail',minWait:180,maxWait:0,baits:{cut:5,sucker:4},spots:{rionegro:5,floodedforest:3,thaipark:3}});
sp({id:'payara',name:'Payara',min:2,max:40,k:14.5,rate:240,act:'lowlight',look:'payara',minWait:30,maxWait:0,baits:{jerk:2,minnow:4,cut:3,crank:3},spots:{rionegro:5,floodedforest:2}});
/* Africa */
sp({id:'nileperch',name:'Nile perch',min:10,max:500,k:13.2,rate:105,act:'lowlight',look:'nileperch',minWait:240,maxWait:0,baits:{cut:3,sucker:5},spots:{nasser:6,victoria:7}});
sp({id:'tigerfish',name:'Tigerfish',min:5,max:70,k:14,rate:135,act:'day',look:'tigerfish',minWait:40,maxWait:0,baits:{jerk:2,cut:5,minnow:1,crank:4},spots:{nasser:3,congo:2,zambezi:8,victoria:1}});
sp({id:'vundu',name:'Vundu catfish',min:10,max:120,k:14.5,rate:94,act:'night',look:'vundu',minWait:240,maxWait:0,baits:{cut:4,sucker:5},spots:{nasser:1,congo:1,zambezi:4}});
/* Europe and Asia */
sp({id:'wels',name:'Wels catfish',min:20,max:300,k:15,rate:65,act:'night',look:'wels',minWait:360,maxWait:0,baits:{cut:3,sucker:5},spots:{danube:5,ebro:7}});
sp({id:'atlanticsalmon',name:'Atlantic salmon',min:5,max:80,k:13.6,rate:79,act:'trout',look:'atlanticsalmon',minWait:120,maxWait:0,baits:{jerk:2,minnow:4,cut:1,crank:2},spots:{lochness:4}});
sp({id:'eel',name:'European eel',min:2,max:25,k:20,rate:43,act:'night',look:'eel',minWait:60,maxWait:0,baits:{cut:4},spots:{lochness:3,ebro:1}});
sp({id:'taimen',name:'Taimen',min:10,max:230,k:15,rate:86,act:'trout',look:'taimen',minWait:300,maxWait:0,baits:{jerk:2,minnow:2,cut:3,sucker:5,crank:1},spots:{baikal:0.5,mongolia:7}});
sp({id:'lenok',name:'Lenok',min:1,max:15,k:13.5,rate:65,act:'trout',look:'lenok',minWait:15,maxWait:600,baits:{jerk:2,worm:3,minnow:4,crank:2,fly:4},spots:{mongolia:6}});
sp({id:'siamesecarp',name:'Siamese giant carp',min:20,max:300,k:12.8,rate:58,act:'day',look:'siamesecarp',minWait:240,maxWait:0,baits:{cut:4},spots:{thaipark:6}});
sp({id:'mekong',name:'Mekong giant catfish',min:50,max:650,k:13.5,rate:0,protected:true,act:'night',look:'mekong',minWait:480,maxWait:0,baits:{cut:2,sucker:4},spots:{thaipark:3}});
sp({id:'biwatrout',name:'Biwa trout',min:1,max:20,k:13.5,rate:72,act:'trout',look:'biwatrout',minWait:30,maxWait:0,baits:{jerk:2,minnow:5,crank:2,fly:2},spots:{biwa:5}});
/* Australia */
sp({id:'murraycod',name:'Murray cod',min:10,max:250,k:13.5,rate:135,act:'night',look:'murraycod',minWait:300,maxWait:0,baits:{jerk:1,cut:3,sucker:5,minnow:1,crank:1},spots:{murray:7}});
sp({id:'goldenperch',name:'Golden perch',min:1,max:25,k:12.5,rate:110,act:'lowlight',look:'goldenperch',minWait:20,maxWait:600,baits:{jerk:2,minnow:4,crank:2},spots:{murray:6}});
sp({id:'barramundi',name:'Barramundi',min:5,max:100,k:13.5,rate:135,act:'lowlight',look:'barramundi',minWait:60,maxWait:0,baits:{shrimp:3,mullet:5,minnow:2},spots:{gbr:6}});
sp({id:'coraltrout',name:'Coral trout',min:3,max:55,k:12.8,rate:160,act:'day',look:'coraltrout',minWait:30,maxWait:0,baits:{squid:6,shrimp:3,mullet:1},spots:{gbr:7}});
/* Arctic */
sp({id:'char',name:'Arctic char',min:1,max:32,k:14,rate:240,act:'trout',look:'char',minWait:30,maxWait:0,baits:{jerk:2,minnow:5,cut:2,crank:2,jig:2,fly:2},spots:{greenland:7}});
sp({id:'cod',name:'Atlantic cod',min:5,max:210,k:13.4,rate:190,act:'deep',look:'cod',minWait:60,maxWait:0,baits:{cut:3,squid:6,deepbait:2},spots:{lofoten:6,greenland:4,arcticdeep:5}});
sp({id:'greenlandhalibut',name:'Greenland halibut',min:5,max:100,k:13.5,rate:255,act:'deep',look:'ghalibut',minWait:120,maxWait:0,baits:{squid:4,deepbait:5,cut:1},spots:{greenland:2,arcticdeep:6}});
sp({id:'greenlandshark',name:'Greenland shark',min:300,max:2200,k:15,rate:0,protected:true,act:'deep',look:'greenlandshark',minWait:600,maxWait:0,baits:{deepbait:5},spots:{arcticdeep:3}});
/* extras so every spot has company */
sp({id:'tilapia',name:'Nile tilapia',min:0.5,max:10,k:11.5,rate:48,act:'day',look:'tilapia',minWait:1,maxWait:300,baits:{worm:5,cut:1},spots:{nasser:4,congo:2,victoria:6,zambezi:2,thaipark:2}});
sp({id:'sharptooth',name:'Sharptooth catfish',min:2,max:60,k:14.5,rate:67,act:'night',look:'sharptooth',minWait:60,maxWait:0,baits:{cut:5,sucker:2},spots:{congo:3,zambezi:4,victoria:3}});
sp({id:'grayling',name:'Arctic grayling',min:0.3,max:6,k:13,rate:58,act:'day',look:'grayling',minWait:1,maxWait:300,baits:{worm:5,minnow:1,jig:2,fly:6},spots:{baikal:3,mongolia:6,greenland:2}});
sp({id:'dolly',name:'Dolly Varden',min:1,max:20,k:13.6,rate:65,act:'trout',look:'dolly',minWait:10,maxWait:600,baits:{jerk:2,minnow:4,crank:1,jig:2,fly:2},spots:{kenai:5,gulfofalaska:0}});
sp({id:'rockfish',name:'Yelloweye rockfish',min:2,max:40,k:12.8,rate:105,act:'deep',look:'rockfish',minWait:20,maxWait:0,baits:{squid:6,deepbait:2},spots:{gulfofalaska:5}});
sp({id:'amberjack',name:'Greater amberjack',min:10,max:160,k:13.6,rate:42,act:'day',look:'amberjack',minWait:60,maxWait:0,baits:{squid:3,mullet:5,shrimp:0.5},spots:{gulfreefs:5}});
sp({id:'gag',name:'Gag grouper',min:3,max:80,k:13,rate:54,act:'any',look:'gag',minWait:40,maxWait:0,baits:{squid:5,shrimp:2,mullet:2},spots:{gulfreefs:5}});
sp({id:'silverperch',name:'Silver perch',min:0.5,max:16,k:12.5,rate:105,act:'day',look:'silverperch',minWait:2,maxWait:400,baits:{worm:5,minnow:1},spots:{murray:5}});
sp({id:'notothen',name:'Antarctic rockcod',min:1,max:12,k:12.5,rate:900,act:'deep',look:'notothen',minWait:20,maxWait:500,baits:{squid:5,deepbait:2},spots:{rosssea:5}});
sp({id:'northernsnakehead',name:'Giant snakehead',min:2,max:40,k:15,rate:61,act:'day',look:'snakehead',minWait:20,maxWait:900,baits:{minnow:4,cut:3,crank:3},spots:{kaveri:1,thaipark:4}});
/* small sea fish: what bites on plain bait over the side when you don't have the big rig */
sp({id:'herring',name:'Pacific herring',small:true,min:0.1,max:1.5,k:12.5,rate:60,act:'any',look:'herring',minWait:0,maxWait:240,baits:{worm:3,minnow:2,cut:4,shrimp:5,squid:3},spots:{lofoten:2,gulfofalaska:6,arcticdeep:3}});
sp({id:'sculpin',name:'Shorthorn sculpin',small:true,min:0.2,max:4,k:11,rate:70,act:'deep',look:'sculpin',minWait:1,maxWait:300,baits:{worm:4,minnow:3,cut:4,shrimp:3,squid:3},spots:{arcticdeep:5,gulfofalaska:3}});
sp({id:'polarcod',name:'Polar cod',small:true,min:0.1,max:1.2,k:12.8,rate:120,act:'deep',look:'polarcod',minWait:0,maxWait:240,baits:{worm:3,minnow:4,cut:3,shrimp:5,squid:4},spots:{arcticdeep:6}});
sp({id:'opelu',name:'Mackerel scad',small:true,min:0.2,max:2,k:12.5,rate:90,act:'day',look:'opelu',minWait:0,maxWait:240,baits:{worm:2,minnow:3,cut:4,shrimp:5,squid:4},spots:{kona:6,openpacific:5}});
sp({id:'silverfish',name:'Antarctic silverfish',small:true,min:0.05,max:0.8,k:13,rate:400,act:'deep',look:'silverfish',minWait:0,maxWait:240,baits:{worm:2,minnow:4,cut:3,shrimp:5,squid:4},spots:{rosssea:7}});
/* Southern Ocean */
sp({id:'toothfish',name:'Antarctic toothfish',min:20,max:300,k:13.5,rate:600,act:'deep',look:'toothfish',minWait:300,maxWait:0,baits:{deepbait:6,squid:3},spots:{rosssea:7}});
sp({id:'icefish',name:'Mackerel icefish',min:0.5,max:7,k:14,rate:900,act:'deep',look:'icefish',minWait:20,maxWait:600,baits:{squid:6,deepbait:1},spots:{rosssea:6}});
/* Added Oct 2026: more US fish */
sp({id:'longnosegar',name:'Longnose gar',min:1,max:50,k:18,rate:12,act:'day',look:'longnosegar',minWait:20,maxWait:0,baits:{minnow:4,cut:2,crank:1,jerk:1},spots:{mississippi:3,neuse:2,guntersville:1.5,lakefork:1,winnebago:1,okeechobee:1}});
sp({id:'spottedgar',name:'Spotted gar',min:0.5,max:10,k:17,rate:14,act:'day',look:'spottedgar',minWait:10,maxWait:0,baits:{minnow:4,worm:1,cut:2},spots:{mississippi:2,lakefork:1.5,guntersville:1,okeechobee:1}});
sp({id:'pinfish',name:'Pinfish',min:0.1,max:1.5,k:11.5,rate:25,act:'day',look:'pinfish',minWait:20,maxWait:240,baits:{worm:5,shrimp:2,cut:1,squid:1},spots:{hatteras:3,keysflats:1,gulfreefs:1.5,everglades:2}});
sp({id:'sheepshead',name:'Sheepshead',min:1,max:21,k:12,rate:30,act:'day',look:'sheepshead',minWait:20,maxWait:0,baits:{shrimp:6,worm:1,cut:1},spots:{hatteras:3,keysflats:3,gulfreefs:3}});
sp({id:'bullshark',name:'Bull shark',min:50,max:500,k:15,rate:22,act:'lowlight',look:'bullshark',minWait:180,maxWait:0,baits:{cut:3,mullet:5,squid:2,sucker:1},spots:{everglades:1.5,keysflats:2,gulfreefs:2,hatteras:0.6,zambezi:1,mississippi:0.3}});
/* Added Oct 2026: Europe, Asia, Africa and the Mariana Trench */
sp({id:'bream',name:'Common bream',min:0.5,max:18,k:12,rate:60,act:'lowlight',look:'bream',minWait:5,maxWait:600,baits:{worm:5,cut:2,minnow:1},spots:{shannon:5,danube:2}});
sp({id:'zander',name:'Zander',min:1,max:40,k:14,rate:80,act:'lowlight',look:'zander',minWait:20,maxWait:0,baits:{minnow:5,jig:5,jerk:4,crank:2,cut:1},spots:{danube:6,ebro:1}});
sp({id:'saithe',name:'Saithe',min:2,max:70,k:13.5,rate:90,act:'any',look:'saithe',minWait:15,maxWait:0,baits:{jig:4,jerk:3,squid:4,cut:3,minnow:1},spots:{lofoten:6}});
sp({id:'omul',name:'Baikal omul',min:0.5,max:7,k:12.5,rate:75,act:'trout',look:'omul',minWait:1,maxWait:400,baits:{worm:3,minnow:4,jig:3},spots:{baikal:7}});
sp({id:'mahseer',name:'Golden mahseer',min:2,max:120,k:13,rate:110,act:'day',look:'mahseer',minWait:60,maxWait:0,baits:{minnow:2,cut:3,sucker:4,worm:1,crank:2,jerk:2},spots:{kaveri:6}});
sp({id:'rohu',name:'Rohu',min:1,max:45,k:13,rate:60,act:'day',look:'rohu',minWait:10,maxWait:0,baits:{worm:4,cut:3},spots:{kaveri:5}});
sp({id:'suzuki',name:'Japanese sea bass',min:1,max:25,k:13.5,rate:80,act:'night',look:'suzuki',minWait:10,maxWait:0,baits:{jerk:5,minnow:4,shrimp:3,crank:3,squid:1},spots:{tokyobay:7}});
sp({id:'madai',name:'Red sea bream',min:1,max:22,k:12.5,rate:95,act:'day',look:'madai',minWait:10,maxWait:0,baits:{shrimp:5,squid:4,cut:1},spots:{tokyobay:5}});
sp({id:'goliathtiger',name:'Goliath tigerfish',min:10,max:154,k:13.5,rate:160,act:'day',look:'goliathtiger',minWait:60,maxWait:0,baits:{cut:5,sucker:3,jerk:1,crank:1},spots:{congo:6}});
sp({id:'sixgill',name:'Bluntnose sixgill shark',min:100,max:1300,k:15,rate:100,act:'deep',look:'sixgill',minWait:360,maxWait:0,baits:{deepbait:5,squid:1},spots:{mariana:4}});
sp({id:'grenadier',name:'Pacific grenadier',small:true,min:2,max:20,k:13,rate:250,act:'deep',look:'grenadier',minWait:30,maxWait:0,baits:{deepbait:3,squid:5,cut:3,worm:1},spots:{mariana:6}});

/* Which fish take the new lures (Nov 2026), and the fish at the new spots. */
var LURE_FISH={
 popper:{largemouth:4,smallmouth:4,spotted:3,peacock:5,pike:2,striper:2,bowfin:1,floridagar:0.5,snook:2,bluefish:2,payara:1,tigerfish:1,barramundi:2,murraycod:0.5,goldenperch:3,suzuki:2,northernsnakehead:3,longnosegar:0.5},
 walker:{largemouth:4,smallmouth:3,spotted:3,striper:5,pike:3,muskie:2,peacock:4,bluefish:3,snook:3,tigerfish:2,payara:2,taimen:1.5,murraycod:1,goldenperch:3,barramundi:2,suzuki:2,spanish:1,reddrum:2},
 frog:{largemouth:6,pike:2,northernsnakehead:5,bowfin:3,peacock:1,floridagar:0.5},
 buzz:{largemouth:5,spotted:3,smallmouth:2,pike:3,muskie:1,bowfin:1,peacock:2,northernsnakehead:2},
 spinnerbait:{largemouth:5,spotted:4,smallmouth:4,pike:5,muskie:2,walleye:2,peacock:3,goldenperch:3,murraycod:3,bowfin:1,striper:1,zander:1},
 spinner:{rainbow:5,brown:5,brook:4,perch:2,steelhead:3,coho:4,chinook:2,atlanticsalmon:3,char:3,grayling:3,lenok:4,dolly:4,biwatrout:4,smallmouth:2,pike:1,kokanee:2,tigerfish:1,mahseer:2,taimen:1},
 plastic:{largemouth:6,smallmouth:4,spotted:5,crappie:1,walleye:2,peacock:2,zander:2,goldenperch:1,channel:0.5},
 swimbait:{largemouth:2,striper:4,pike:3,muskie:4,peacock:2,snook:2,murraycod:1.5,goldenperch:3,taimen:3,wels:1,zander:2,mahseer:2,goliathtiger:2,nileperch:2,tigerfish:2,barramundi:2,arapaima:0.5,payara:2,laketrout:2,chinook:1,atlanticsalmon:1,bluefish:2,reddrum:1},
 spoon:{laketrout:5,perch:3,walleye:3,pike:4,char:4,cisco:2,whitefish:1,burbot:2,coho:2,chinook:2,rainbow:2,brown:2,kokanee:3,grayling:1,dolly:2,omul:2,taimen:1,spanish:2,bluefish:2},
 bucktail:{flounder:5,striper:4,bluefish:4,reddrum:3,snook:3,cod:3,saithe:4,lingcod:3,halibut:2,gag:2,barracuda:1,spanish:2,amberjack:2,rockfish:3,coraltrout:2,snapper:1,madai:2,suzuki:1,bonefish:1,permit:1},
 saltpopper:{gt:6,tarpon:2,barracuda:3,bluefish:4,amberjack:3,spanish:2,snook:2,striper:3,suzuki:2,barramundi:3,coraltrout:2,reddrum:1},
 paddletail:{snook:5,reddrum:5,barramundi:5,tarpon:2,flounder:4,suzuki:3,spanish:1,striper:3,bluefish:2,gag:1,coraltrout:1,madai:1}
};
var SPOT_FISH={
 santeecooper:{bluecat:4,channel:4,flathead:2,striper:3,largemouth:4,crappie:4,bluegill:3,bowfin:1,longnosegar:1},
 toledobend:{largemouth:7,crappie:4,bluegill:4,channel:3,bluecat:1,flathead:1,spottedgar:1,longnosegar:1},
 champlain:{perch:6,pike:3,laketrout:2,walleye:2,smallmouth:1,whitefish:1,burbot:1},
 erie:{walleye:8,perch:6,smallmouth:4,drum:3,channel:2,steelhead:1},
 salmonriver:{chinook:6,coho:4,steelhead:5,brown:3,smallmouth:1},
 thousandislands:{smallmouth:6,pike:4,muskie:2,perch:4,walleye:2,largemouth:2,drum:1},
 kentuckylake:{crappie:7,largemouth:3,smallmouth:2,bluecat:3,channel:3,flathead:1,bluegill:3,drum:2},
 atchafalaya:{largemouth:4,crappie:3,bluegill:3,channel:3,bluecat:2,flathead:2,bowfin:3,gar:2,spottedgar:2,longnosegar:1,drum:2},
 islamorada:{bonefish:4,permit:1.5,tarpon:3,barracuda:3,snook:1,pinfish:2,sheepshead:2,bullshark:1,snapper:2},
 bocagrande:{tarpon:6,snook:3,bullshark:2,goliath:1,pinfish:3,sheepshead:2,reddrum:2,gag:1},
 homer:{halibut:6,lingcod:2,rockfish:3,chinook:2,coho:2,herring:2,sculpin:1,dolly:1},
 fraser:{whitesturgeon:6,chinook:3,coho:2,steelhead:2},
 cabo:{marlin:5,yellowfin:4,mahi:5,wahoo:3},
 tay:{atlanticsalmon:6,brown:4,grayling:2,pike:1,eel:1},
 kariba:{tigerfish:7,vundu:3,tilapia:4,sharptooth:3},
 maryriver:{barramundi:7,bullshark:1}
};
S.forEach(function(o){ Object.keys(LURE_FISH).forEach(function(b){ if(LURE_FISH[b][o.id]) o.baits[b]=LURE_FISH[b][o.id]; });
  Object.keys(SPOT_FISH).forEach(function(sp){ if(SPOT_FISH[sp][o.id]) o.spots[sp]=SPOT_FISH[sp][o.id]; }); });
D.SPECIES=S;
/* ---------- Events. Limited-time fish, clothes and paint. An event is on from start until end (exact times). ---------- */
D.EVENTS={halloween:{name:'Halloween',start:'2026-10-28T00:00:00-04:00',end:'2026-11-02T00:00:00-05:00'},
 /* Christmas: all of December, through New Year's Day (Eastern). gifts: a present to open every day from giftsFrom until Christmas Day;
    a day you missed can still be opened later. coins = money, item = something to wear or a boat paint, furn = something for your cabin in Harlow. */
 christmas:{name:'Christmas',start:'2026-12-01T00:00:00-05:00',end:'2027-01-02T00:00:00-05:00',giftsFrom:'2026-12-01',gifts:(function(){ var g=[], extra={3:{item:'hat_snowcap'},5:{item:'coat_gingerbread'},7:{furn:'tree'},9:{item:'pants_candy'},11:{item:'hat_antlers_gold'},13:{item:'coat_snowcamo'},
     15:{item:'paint_snow'},17:{item:'boots_elf'},19:{item:'coat_ugly'},20:{furn:'lantern'},21:{item:'hat_nutcracker'},23:{item:'paint_aurora'},24:{coins:100000,item:'paint_sleigh'},25:{coins:500000,items:['hat_santa_gold','coat_santa_gold']}};
   for(var d=1;d<=25;d++) g.push(Object.assign({coins:1000*d},extra[d]||{})); return g; })(),
   /* the presents as they were on December 1-2, before they were made bigger: players who opened one then get the difference */
   oldGift:{base:200,perDay:100}}};
D.eventOn=function(id,now){ var e=D.EVENTS[id]; if(!e) return false; now=now||(root.NET&&root.NET.now?root.NET.now():Date.now()); return now>=Date.parse(e.start)&&now<Date.parse(e.end); };
/* Spooky fish: only bite while Halloween is on, all over Home waters. They are not part of the index (so nobody misses out). */
var HOME_FRESH={basslake:2,farmpond:2,walden:2,harlemmeer:2,lakefork:2,guntersville:2,lanier:2,clearlake:2,basslakeca:2,bigbear:2,neuse:2,newriver:2,davidson:2};
D.EVENT_SPECIES=[
 {id:'ghostcarp',name:'Ghost carp',event:'halloween',min:3,max:45,k:13,rate:60,act:'night',look:'ghostcarp',minWait:3,maxWait:0,baits:{worm:3,cut:3,minnow:1,sucker:1},spots:HOME_FRESH,
  desc:'A pale, see-through carp that only shows up around Halloween. It glows faintly at night.'},
 {id:'pumpkinbass',name:"Jack-o'-lantern bass",event:'halloween',min:1,max:16,k:11.6,rate:90,act:'lowlight',look:'pumpkinbass',minWait:2,maxWait:0,baits:{jerk:4,crank:4,jig:3,minnow:2,worm:0.5},spots:{basslake:2,farmpond:1.5,lakefork:2,guntersville:2,clearlake:2,lanier:1.5,neuse:1.5,basslakeca:1.5},
  desc:'An orange bass with a grin carved down its side. Bites best when the light is low.'},
 /* Christmas fish: all over Home waters for the whole event. */
 {id:'peppermintperch',name:'Peppermint perch',event:'christmas',min:0.3,max:5,k:12,rate:60,act:'panfish',look:'peppermintperch',minWait:0,maxWait:0,baits:{worm:4,minnow:2,jig:2,spinner:2,spoon:2,fly:1},spots:HOME_FRESH,
  desc:'Striped red and white like a candy cane. It turns up in Home waters every December and bites all day long.'},
 {id:'snowtrout',name:'Snowflake trout',event:'christmas',min:0.5,max:22,k:13,rate:45,act:'lowlight',look:'snowtrout',minWait:5,maxWait:0,baits:{fly:5,spinner:4,minnow:3,jerk:2,crank:2,spoon:2,worm:1.5},spots:{basslake:1.5,farmpond:1.5,walden:2,harlemmeer:1.5,lakefork:1.5,guntersville:1.5,lanier:1.5,clearlake:1.5,basslakeca:2,bigbear:2,neuse:1.5,newriver:1.5,davidson:2},
  desc:'An icy blue trout dusted with white, as if it had been snowed on. Bites best when the light is low.'},
 {id:'rudolphgar',name:'Red-nosed gar',event:'christmas',min:2,max:45,k:18,rate:40,act:'night',look:'rudolphgar',minWait:10,maxWait:0,baits:{minnow:4,sucker:3,cut:3,crank:1,jerk:1},spots:{basslake:1.5,farmpond:1.5,walden:1.5,harlemmeer:1.5,lakefork:2,guntersville:2,lanier:1.5,clearlake:1.5,basslakeca:1.5,bigbear:1.5,neuse:2,newriver:1.5,davidson:1},
  desc:'A long brown gar whose nose glows red in the dark. Old anglers say it leads the other fish home on Christmas Eve. A night fish.'},
 {id:'phantomdrum',name:'Phantom drum',event:'halloween',min:5,max:70,k:13,rate:70,act:'night',look:'phantomdrum',minWait:10,maxWait:0,baits:{cut:4,mullet:3,shrimp:2,worm:1},spots:{hatteras:2},
  desc:'A purple drum with a glowing green eyespot, said to haunt the surf at Cape Hatteras on Halloween nights.'}
];
D.EVENT_SPECIES.forEach(function(o){ o.rate=Math.max(1,Math.round(o.rate*D.VALUE_MULT)); });
/* Legend-only fish: never bite on their own, only as a legend. */
D.LEGEND_SPECIES=[
 {id:'megalodon',name:'Megalodon',event:'legend',min:20000,max:100000,k:15,rate:0,protected:true,act:'deep',look:'megalodon',minWait:0,maxWait:0,baits:{},spots:{},
  desc:'The biggest shark that ever lived. Everyone says it went extinct millions of years ago.'}
];
D.ALL_SPECIES=S.concat(D.EVENT_SPECIES).concat(D.LEGEND_SPECIES);

/* ---------- Gear. Each buys once. ---------- */
D.LINE_TESTS=[15,30,60,150,400,1000];
D.REEL_SNAP=[0.6,0.5,0.4,0.3,0.22,0.15,0.08];
/* Rods make fish bigger: the size cap goes up and big fish come more often. */
D.ROD_BONUS=[0,0.05,0.09,0.13,0.18,0.24,0.30];
D.GEAR=[
 {id:'line1',name:'30 lb line',price:300,kind:'line',lvl:1,desc:'Holds fish up to 30 lb without snapping.'},
 {id:'line2',name:'60 lb line',price:1200,kind:'line',lvl:2,desc:'Holds fish up to 60 lb.'},
 {id:'line3',name:'150 lb line',price:4000,kind:'line',lvl:3,desc:'Holds fish up to 150 lb.'},
 {id:'line4',name:'400 lb line',price:25000,kind:'line',lvl:4,desc:'Big-game line. Holds fish up to 400 lb.'},
 {id:'line5',name:'1,000 lb line',price:120000,kind:'line',lvl:5,desc:'Deep-sea cable. Holds anything up to 1,000 lb.'},
 {id:'reel1',name:'Spincast reel',price:30,kind:'reel',lvl:1,desc:'The push-button kind. Fish too heavy for your line get away 50% of the time instead of 60%.'},
 {id:'reel2',name:'Spinning reel',price:70,kind:'reel',lvl:2,desc:'Overweight fish get away 40% of the time. Lure fights are a little easier.'},
 {id:'reel3',name:'Baitcasting reel',price:150,kind:'reel',lvl:3,desc:'Overweight fish get away 30% of the time. Lure fights are easier.'},
 {id:'reel4',name:'Saltwater spinning reel',price:300,kind:'reel',lvl:4,desc:'Sealed against salt. Overweight fish get away 22% of the time.'},
 {id:'reel5',name:'Big-game reel',price:700,kind:'reel',lvl:5,desc:'A two-speed lever-drag reel. Overweight fish get away 15% of the time.'},
 {id:'reel6',name:'Tournament reel',price:1500,kind:'reel',lvl:6,desc:'The best drag money can buy. Overweight fish get away only 8% of the time, and lure fights are much easier.'},
 {id:'rod1',name:'Ultralight rod',price:40,kind:'rod',lvl:1,desc:'Light and lively. Fish are 5% bigger.'},
 {id:'rod2',name:'Medium spinning rod',price:75,kind:'rod',lvl:2,desc:'An all-rounder. Fish are 9% bigger.'},
 {id:'rod3',name:'Bass casting rod',price:150,kind:'rod',lvl:3,desc:'Stiff backbone for hook-sets. Fish are 13% bigger.'},
 {id:'rod4',name:'Surf rod',price:250,kind:'rod',lvl:4,desc:'Twelve feet long, casts a mile. Fish are 18% bigger.'},
 {id:'rod5',name:'Graphite pro rod',price:500,kind:'rod',lvl:5,desc:'Feels every bump. Fish are 24% bigger.'},
 {id:'rod6',name:'Custom tournament rod',price:3000,fixed:true,kind:'rod',lvl:6,desc:'Hand-wrapped by a rod builder. Fish are 30% bigger.'},
 {id:'hole2',name:'Second line',price:400,kind:'lines',lvl:2,desc:'Fish two lines at once.'},
 {id:'hole3',name:'Third line',price:1250,kind:'lines',lvl:3,desc:'Fish three lines at once.'},
 {id:'hole4',name:'Fourth line',price:4250,kind:'lines',lvl:4,desc:'Fish four lines at once, the most allowed.'},
 {id:'finder1',name:'Fish finder',price:600,kind:'finder',lvl:1,desc:'Finds fish for you: bait bites come 15% sooner (same size fish). Shows the shape of what is on your hook.'},
 {id:'finder2',name:'Sonar finder',price:5000,kind:'finder',lvl:2,desc:'Bait bites come 25% sooner (same size fish). Shows the kind and exact weight of the fish on your hook.'},
 {id:'finder3',name:'Legend finder',price:50000,kind:'finder',lvl:3,desc:'Bait bites come 30% sooner, legends are 25% more likely to bite, and it glows when a legend is circling your bait.'},
 {id:'comfort',name:'Heater and cooler',price:2500,kind:'comfort',lvl:1,desc:'Bites come 25% sooner everywhere.'},
 {id:'paddle',name:'Paddleboard',price:0,kind:'boat',lvl:0,perk:{},desc:'Where every angler starts. Fine for ponds and lakes from the shore.'},
 {id:'kayak',name:'Fishing kayak',price:600,kind:'boat',lvl:1,perk:{},desc:'Gets you onto big lakes and rivers. Freshwater only.'},
 {id:'skiff',name:'Dinghy skiff',price:2500,kind:'boat',lvl:2,perk:{},desc:'A little outboard skiff. Handles rivers, swamps, flats and reefs.'},
 {id:'bassboat',name:'Bass boat',price:9000,kind:'boat',lvl:3,perk:{fresh:0.85},desc:'Fast and low. Bites come 15% sooner on freshwater.'},
 {id:'console',name:'Center console',price:30000,kind:'boat',lvl:4,perk:{salt:0.85,troll:0.9},desc:'A real saltwater boat. Bites come 15% sooner on salt water.'},
 {id:'sportfisher',name:'Sportfisher',price:60000,kind:'boat',lvl:5,perk:{troll:0.8,salt:0.9},desc:'Outriggers and a fighting chair. Needed to troll for tuna and marlin. Trolling bites 20% sooner.'},
 {id:'trawler',name:'Expedition trawler',price:250000,kind:'boat',lvl:6,perk:{deep:0.8,polar:0.8,troll:0.85},desc:'An ice-class steel boat with a crane. Deep-drop and polar bites come 20% sooner.'},
 {id:'yacht',name:'Golden mega yacht',price:1500000,kind:'boat',lvl:7,perk:{all:0.78},desc:'The flex. Bites come 22% sooner everywhere, and everyone can see it.'},
 {id:'superyacht',name:'Dilbar superyacht',price:750000000,fixed:true,kind:'boat',lvl:8,perk:{all:0.5,size:0.2,luck:2},crew:12,desc:'Based on Dilbar, the most expensive yacht in the world (about $750 million). The real one is 512 feet long with two helipads and the biggest indoor pool on any yacht. Bites come twice as fast everywhere, every fish is 20% bigger, legends are twice as likely to bite, a deep-drop rig is built in, and it carries a crew of 12.'},
 {id:'devboat',name:'Dev Flagship',price:0,kind:'boat',lvl:9,perk:{all:0.7},secret:true,crew:12,desc:'One of one. Only the maker of One Cast has it. Fishes every water on Earth with a deep-drop rig built in, bites come 30% sooner, and it carries a crew of 12.'},
 {id:'book_fresh',name:'Freshwater guidebook',price:1700,kind:'book',lvl:1,desc:'Every freshwater fish: when they bite, what they eat and where to find them, plus hints for hunting every freshwater legend.'},
 {id:'book_salt',name:'Saltwater guidebook',price:7500,kind:'book',lvl:1,desc:'Every saltwater fish: when they bite, what they eat and where to find them, plus hints for hunting every saltwater legend.'},
 {id:'deeprig',name:'Deep-drop rig',price:150000,kind:'method',lvl:1,desc:'An electric reel and 1,000 feet of braided line. Without it, deep-drop spots only give you small fish near the surface.'}
];

/* ---------- The weekend derby. Every Saturday and Sunday (US Eastern time) one Home waters fish is featured;
   the biggest one caught that weekend wins. Everyone who enters gets a little something. ---------- */
/* Harlow, the town. Friendship: every villager has up to 10 hearts. hearts = the points you need for 1 heart, 2 hearts...
   (each heart takes longer than the last). Talking once a day and giving a fish once a day earn points; what a fish is
   worth depends on that villager's taste, and a big one counts 1.5x. dayCap = the most one friendship can grow in a day,
   however hard you try (so nobody can rush the story).
   events: the reward for the story scene at that many hearts. The scenes themselves are in js/town-people.js. */
D.TOWN={tz:'America/New_York',hearts:[250,500,850,1200,1650,2100,2700,3300,4050,4800],maxHearts:10,dayCap:100,talk:20,gift:{love:80,like:55,ok:30,dislike:-20,hate:-40},big:1.5,bigAt:0.6,
 people:{
  opal:{love:['rainbow','brook','crappie'],like:['brown','perch','pumpkinseed','kokanee','walleye','atlanticsalmon'],dislike:['carp','bowfin'],hate:['bullshark','longnosegar'],events:{2:{coins:500},4:{item:'coat_harlow'},6:{coins:5000},8:{coins:15000},10:{furn:'k_key'}}},
  gus:{love:['channel','flathead','bluecat'],like:['carp','bowfin','drum','walleye','vundu','wels','redtail'],dislike:['rainbow','brook','pumpkinseed'],hate:['pinfish'],events:{2:{coins:500},4:{item:'hat_gus'},6:{coins:5000},8:{coins:15000},10:{furn:'k_book'}}},
  rosa:{love:['walleye','perch','flounder'],like:['crappie','bluegill','striper','rainbow','snapper','halibut','pompano','reddrum','cod'],dislike:['carp','gar','longnosegar','spottedgar'],hate:['bowfin','bullshark'],events:{2:{coins:500},4:{item:'hat_chef'},6:{coins:5000},8:{coins:15000},10:{furn:'k_pot'}}},
  mae:{love:['bowfin','longnosegar','lakesturgeon','whitesturgeon','arapaima','sixgill'],like:['spottedgar','gar','floridagar','muskie','pike','eel','burbot','icefish','notothen'],dislike:['carp','northernsnakehead'],hate:[],events:{2:{coins:500},4:{item:'coat_lab'},6:{coins:5000},8:{coins:15000},10:{furn:'k_sonar'}}},
  rex:{love:['largemouth','muskie','marlin','peacock'],like:['smallmouth','spotted','striper','pike','gt','bluefin'],dislike:['perch','pumpkinseed','chub'],hate:['bluegill'],events:{2:{coins:500},4:{item:'hat_rex'},6:{coins:5000},8:{coins:15000},10:{furn:'k_ribbons'}}},
  juno:{love:['spottedgar','eel','sculpin','piranha','icefish'],like:['bowfin','longnosegar','bullshark','carp','chub','pinfish','payara','goliathtiger','tigerfish'],dislike:['rainbow','brown'],hate:['walleye'],events:{2:{coins:500},4:{item:'hat_juno'},6:{coins:5000},8:{coins:15000},10:{furn:'k_sub'}}},
  silas:{love:['striper','bluefish','halibut','reddrum'],like:['flounder','spanish','pompano','sheepshead','cod','snapper','mahi','wahoo','yellowfin'],dislike:['bluegill','pumpkinseed','crappie'],hate:['carp'],events:{2:{coins:500},4:{item:'coat_pea'},6:{coins:5000},8:{coins:15000},10:{furn:'k_wheel'}}},
  birdie:{far:'trail',love:['brook','kokanee','grayling'],like:['rainbow','brown','perch','bluegill','pumpkinseed','cisco','whitefish'],dislike:['carp','channel','drum'],hate:['bullshark','flathead'],events:{2:{coins:500},4:{item:'hat_bee'},6:{coins:5000},8:{coins:15000},10:{furn:'k_honey'}}},
  ines:{far:'road',love:['laketrout','burbot','whitefish'],like:['walleye','pike','cisco','lakesturgeon','steelhead','chinook','coho'],dislike:['bluegill','pumpkinseed'],hate:['carp'],events:{2:{coins:500},4:{item:'coat_hivis'},6:{coins:5000},8:{coins:15000},10:{furn:'k_gauge'}}},
  hank:{love:['smallmouth','brown','pike'],like:['walleye','perch','channel','laketrout','chinook','coho'],dislike:['pinfish','spot'],hate:['bullshark'],events:{2:{coins:500},4:{item:'pants_work'},6:{coins:5000},8:{coins:15000},10:{furn:'k_chair3'}}}
  },
 /* Rebuilding the town. Each project needs fish from your bucket and coins. needs = projects that must be finished first.
    days = how long the work takes (real days) once everything has been handed over.
    The story text for each one is in js/town-work.js. */
 projects:{
  diner:{name:'Reopen the Diner',who:'rosa',days:1,coins:1500,fish:{bluegill:6,perch:4,crappie:3,largemouth:2},reward:{coins:1000}},
  museum:{name:'Reopen the Museum',who:'mae',days:1,coins:2500,fish:{bluegill:1,pumpkinseed:1,perch:1,crappie:1,largemouth:1,smallmouth:1,channel:1,carp:1},reward:{coins:1500}},
  shop:{name:'Rebuild the Workshop',who:'hank',days:2,coins:15000,fish:{smallmouth:6,channel:5,walleye:4,brown:3},reward:{coins:3000}},
  light:{name:'Relight the Lighthouse',who:'silas',days:2,needs:['shop'],coins:60000,fish:{striper:5,bluefish:5,flounder:3,reddrum:2},reward:{item:'hat_keeper'}},
  road:{name:'Clear the Dam Road',who:'hank',days:2,needs:['shop'],coins:40000,fish:{pike:5,laketrout:3,muskie:1},reward:{coins:5000}},
  fest:{name:'Bring Back Harlow Days',who:'opal',days:1,needs:['diner','museum'],coins:25000,fish:{crappie:10,walleye:8,rainbow:6},reward:{item:'coat_fest'}},
  trail:{name:'Clear the Woods Trail',who:'opal',days:1,needs:['shop'],coins:20000,fish:{bluegill:8,pumpkinseed:4,brown:3},reward:{coins:2500}},
  /* hearts = how good a friend you have to be with these people before the project can start */
  boat:{name:'Build Walt\'s Boat',who:'hank',days:5,needs:['shop','light','road'],hearts:{hank:8,silas:8},coins:250000,fish:{walleye:6,pike:4,muskie:2,lakesturgeon:1},reward:{coins:0}}
 },
 /* The museum: give it one of every fish. perFish = you are paid this many times the fish's value. regions = the prize for
    finishing every fish from that part of the world. all = the prize for the whole collection. */
 museum:{perFish:2,regions:{home:5000,northwoods:8000,greatlakes:10000,mississippi:10000,everglades:15000,keys:20000,pnw:25000,pacific:40000,amazon:40000,africa:40000,eurasia:40000,australia:40000,arctic:60000,southern:80000},all:500000,allItem:'hat_curator'},
 /* The job board: n jobs a day. Pay = what the fish are worth times mult (at least min), plus friend points with whoever asked. */
 jobs:{n:3,friend:30,mult:2.5,min:150},
 /* Your cabin. up = what Hank charges to make it bigger (level 1 to 2, 2 to 3). mountFee = to mount a fish on the wall.
    furni = things to put in it: w,h in floor tiles; wall = hangs on the wall; flat = lies on the floor (a rug: other things can stand on it).
    start = what every cabin has to begin with. */
 cabin:{up:[25000,150000],mountFee:250,mounts:24,maxEach:9,
  start:{rug_blue:1,table:1,chair:1,plant:1},
  furni:{
   rug_blue:{name:'Blue rug',price:300,w:4,h:2,flat:true},rug_red:{name:'Red rug',price:300,w:4,h:2,flat:true},rug_green:{name:'Green rug',price:300,w:2,h:2,flat:true},
   table:{name:'Wooden table',price:400,w:2,h:1},chair:{name:'Chair',price:150,w:1,h:1},couch:{name:'Couch',price:900,w:2,h:1},armchair:{name:'Armchair',price:500,w:1,h:1},
   plant:{name:'Potted plant',price:200,w:1,h:1},lamp:{name:'Floor lamp',price:350,w:1,h:1},bookcase:{name:'Bookcase',price:800,w:2,h:1},tank:{name:'Fish tank',price:2500,w:2,h:1},
   desk:{name:'Writing desk',price:700,w:2,h:1},display:{name:'Glass display case',price:1500,w:2,h:1},stove:{name:'Kitchen stove',price:3000,w:2,h:1},
   crate:{name:'Tackle crate',price:100,w:1,h:1},barrel:{name:'Barrel',price:100,w:1,h:1},
   /* festival prizes: bought with festival tickets, not coins */
   tree:{name:'Winter tree',w:1,h:1,fest:true},lantern:{name:'Paper lantern',w:1,h:1,fest:true},vase:{name:'Vase of spring flowers',w:1,h:1,fest:true},pumpkin:{name:'Harvest pumpkin',w:1,h:1,fest:true},bunting:{name:'Festival bunting',w:1,h:1,wall:true,fest:true},
   /* keepsakes: given by friends at ten hearts (and one at the end of the story). Never sold. */
   k_key:{name:'Key to the town',w:1,h:1,wall:true,gift:true},k_book:{name:'The First-Fish Book',w:1,h:1,gift:true},k_pot:{name:'Abuela\'s stew pot',w:1,h:1,gift:true},k_sonar:{name:'Framed sonar print',w:1,h:1,wall:true,gift:true},
   k_ribbons:{name:'Nine red ribbons',w:1,h:1,wall:true,gift:true},k_sub:{name:'SUB-1 (recovered)',w:1,h:1,gift:true},k_wheel:{name:'Ship\'s wheel',w:1,h:1,wall:true,gift:true},k_chair3:{name:'The three-legged chair',w:1,h:1,gift:true},
   k_honey:{name:'Jar of woods honey',w:1,h:1,gift:true},k_gauge:{name:'Brass depth gauge',w:1,h:1,wall:true,gift:true},k_lantern:{name:'Walt\'s lantern',w:1,h:1,gift:true},k_diary:{name:'Walt\'s diary, bound',w:1,h:1,gift:true},
   frame1:{name:'Painting: goldfish',price:250,w:1,h:1,wall:true},frame2:{name:'Painting: old pike',price:250,w:1,h:1,wall:true},frame3:{name:'Painting: sunfish',price:250,w:1,h:1,wall:true},
   window:{name:'Window',price:300,w:1,h:1,wall:true},clock:{name:'Wall clock',price:400,w:1,h:1,wall:true}
  }},
 /* Festivals: one each season, once Harlow Days is brought back. from/to are [month, day] in Harlow time (a festival may run
    over New Year). tasks: bring these fish during the festival for tickets. shop: prizes you buy with tickets. */
 fests:{
  winter:{name:'Winter Lights',from:[12,18],to:[1,2],tasks:[{sp:'perch',n:5,tix:3},{sp:'crappie',n:5,tix:3},{sp:'rainbow',n:3,tix:3},{sp:'walleye',n:3,tix:4},{sp:'pike',n:2,tix:5},{sp:'laketrout',n:1,tix:6}],
    shop:[{item:'hat_earmuffs',tix:6},{item:'coat_winter',tix:8},{furn:'tree',tix:5},{furn:'lantern',tix:5}]},
  spring:{name:'The Spring Run',from:[4,10],to:[4,20],tasks:[{sp:'rainbow',n:4,tix:3},{sp:'brook',n:3,tix:3},{sp:'crappie',n:5,tix:3},{sp:'walleye',n:3,tix:4},{sp:'smallmouth',n:3,tix:5},{sp:'steelhead',n:1,tix:6}],
    shop:[{item:'hat_blossom',tix:6},{item:'coat_slicker',tix:8},{furn:'vase',tix:5},{furn:'lantern',tix:5}]},
  summer:{name:'Harlow Days',from:[7,1],to:[7,11],tasks:[{sp:'bluegill',n:8,tix:3},{sp:'largemouth',n:4,tix:3},{sp:'channel',n:4,tix:3},{sp:'carp',n:2,tix:4},{sp:'striper',n:2,tix:5},{sp:'flathead',n:1,tix:6}],
    shop:[{item:'hat_harlow',tix:6},{item:'coat_parade',tix:8},{furn:'bunting',tix:5},{furn:'lantern',tix:5}]},
  fall:{name:'Harvest Fish Fry',from:[10,10],to:[10,20],tasks:[{sp:'perch',n:6,tix:3},{sp:'brown',n:3,tix:3},{sp:'smallmouth',n:4,tix:3},{sp:'coho',n:1,tix:4},{sp:'chinook',n:1,tix:5},{sp:'muskie',n:1,tix:6}],
    shop:[{item:'hat_harvest',tix:6},{item:'coat_flannel',tix:8},{furn:'pumpkin',tix:5},{furn:'lantern',tix:5}]}
 },
 /* Cooking. Rosa (or the stove in your cabin) turns fish, and things you find in the woods, into a meal. A meal helps your
    fishing for a while. buff: sell = fish sell for this % more; bite = bites come this % sooner; size = fish run this % bigger;
    luck = legends are this % likelier. One meal at a time: a new one replaces the old one. hearts = how well Rosa has to know you. */
 meals:{
  fry:{name:'Panfish fry',hearts:0,mins:30,fish:{bluegill:2},buff:{sell:3}},
  chowder:{name:'Lake chowder',hearts:1,mins:45,fish:{perch:2,crappie:1},buff:{bite:5}},
  tacos:{name:'Catfish tacos',hearts:2,mins:60,fish:{channel:2},bag:{herb:1},buff:{sell:5}},
  smoked:{name:'Smoked trout',hearts:3,mins:60,fish:{rainbow:2},bag:{herb:1},buff:{size:3}},
  pie:{name:'Wild berry pie',hearts:4,mins:60,bag:{berry:4},buff:{bite:8}},
  walleye:{name:'Walleye and mushrooms',hearts:5,mins:90,fish:{walleye:2},bag:{mushroom:2},buff:{sell:8}},
  stew:{name:'Abuela\'s fish stew',hearts:6,mins:120,fish:{walleye:1,perch:2,channel:1},bag:{mint:1},buff:{luck:25}},
  feast:{name:'The Captain\'s feast',hearts:8,mins:120,fish:{striper:2,halibut:1},bag:{mushroom:2,herb:2},buff:{sell:10,bite:5}}
 },
 /* Things to pick in Whisper Woods and up at the dam. Each spot can be picked once a day. max = how many of each you can carry.
    spots: id -> [what grows there, the project that opens the way]. Where each spot is on the map is in js/town-wild.js. */
 forage:{max:30,items:{berry:{name:'Wild berries'},mushroom:{name:'Mushrooms'},herb:{name:'Wild herbs'},mint:{name:'River mint'}},
  spots:{w1:['berry','trail'],w2:['berry','trail'],w3:['mushroom','trail'],w4:['mushroom','trail'],w5:['herb','trail'],w6:['herb','trail'],w7:['berry','trail'],w8:['mushroom','trail'],
         d1:['herb','road'],d2:['mushroom','road'],d3:['mint','road'],d4:['berry','road'],d5:['herb','road']}},
 /* Letters in your mailbox. Each one comes once, when its condition comes true. when: done = a finished project; hearts = {person: hearts};
    met = how many people you have met; mus = fish in the museum; cabin = cabin size; fin = the end of the story. The words are in js/town-more.js. */
 mail:{
  welcome:{from:'opal',when:{},gift:{coins:250}},
  gus:{from:'gus',when:{hearts:{gus:1}},gift:{coins:300}},
  county:{from:null,when:{met:8},gift:{}},
  diner:{from:'rosa',when:{done:'diner'},gift:{coins:500}},
  museum:{from:'mae',when:{mus:10},gift:{coins:2000}},
  rex:{from:'rex',when:{hearts:{rex:3}},gift:{}},
  opal2:{from:'opal',when:{done:'shop'},gift:{coins:1000}},
  hank:{from:'hank',when:{cabin:2},gift:{furn:'lamp'}},
  juno:{from:'juno',when:{hearts:{juno:5}},gift:{furn:'crate'}},
  silas:{from:'silas',when:{done:'light'},gift:{coins:3000}},
  ines:{from:'ines',when:{done:'road'},gift:{}},
  birdie:{from:'birdie',when:{hearts:{birdie:2}},gift:{bag:{berry:3}}},
  walt:{from:null,when:{fin:true},gift:{coins:25000}}
 },
 /* The end of the story, and after. everyone = the friends who each have to be at eight hearts (and have told you so).
    bell: once the story is finished you can ring the bell on the beach once a day for a blessing (same kinds of help as a meal). */
 /* days = once everyone is ready, how long Ines needs to close the gates and still the lake before the boat can go out.
    diary: pages of your grandfather's diary turn up around town, one a day. The words and the hiding places are in js/town-diary.js. */
 finale:{needs:'boat',everyone:['opal','gus','rosa','mae','rex','juno','silas','hank','birdie','ines'],hearts:8,days:7,reward:{item:'hat_walt',furn:'k_lantern',coins:50000}},
 bell:{mins:60,buff:{luck:20,size:2}},
 diary:{pages:24,reward:{furn:'k_diary',coins:20000}}
};
/* how many hearts a friendship of this many points is worth */
D.townHearts=function(p){ var hs=D.TOWN.hearts, n=0; while(n<hs.length&&(p||0)>=hs[n]) n++; return n; };
/* Clubs and the Lodge. max = members per club; create = cost to start one; lodge = coins to build each level (level N: fish sell
   N% higher and bites come N% sooner for every member); prizes = coins each scoring member of the top 3 clubs wins every week;
   minPts = pounds a member must score that week to share the prize; fishCap = the most one fish can score. */
D.CLUBS={max:20,create:5000,lodge:[75000,400000,1500000,7500000,40000000],prizes:[25000,12000,6000],minPts:100,fishCap:500};
D.LODGE_NAMES=['Campsite','Fishing shack','Log cabin','Lake house','Grand lodge','Legendary lodge'];
D.DERBY={tz:'America/New_York',
  rotation:['largemouth','rainbow','channel','crappie','smallmouth','reddrum','carp','brown','striper','bluegill','walleye','bluefish'],
  /* prizes: 1st, 2nd, 3rd ... 10th. entry: what everyone who entered gets on top. */
  prizes:[100000,50000,25000,10000,10000,5000,5000,5000,5000,5000], entry:500, hat:'hat_derby',
  /* special weekends: the featured fish for that weekend instead of the rotation */
  special:{'d2026-10-31':{sp:'ghostcarp',name:'Halloween Ghost Carp Derby'},'d2026-12-05':{sp:'peppermintperch',name:'Peppermint Perch Derby'},'d2026-12-12':{sp:'snowtrout',name:'Snowflake Trout Derby'},
    'd2026-12-19':{sp:'rudolphgar',name:'Red-Nosed Gar Christmas Derby'},'d2026-12-26':{sp:'peppermintperch',name:'Boxing Day Perch Derby'}},
  /* a hand-written tip for each featured fish (the derby page adds where, baits and times from the fish data) */
  tips:{peppermintperch:'Peppermint perch are in every freshwater spot in Home waters this December and bite all day. Worms get the most bites; minnows, jigs and spinners left a little longer find the big candy canes.',
    snowtrout:'Snowflake trout like low light: fish at dawn or dusk (local time at the spot). A dry fly or a spinner worked well gets quick ones, and a minnow left to soak finds the giants. Walden Pond, Big Bear and the Davidson River have the most.',
    rudolphgar:'The red-nosed gar only feeds after dark, so fish at night (local time at the spot) with a minnow, a sucker or cut bait, and let it soak: the longer the wait, the bigger the gar. Lake Fork, Guntersville and the Neuse River have the most.',
    ghostcarp:'Ghost carp only show up for Halloween, in every freshwater spot in Home waters. They are night fish, so fish after dark (local time at the spot) with worms or cut bait, and let it soak: the longer the wait, the bigger the ghost.',
    largemouth:'Big bass hide near cover and feed hardest at dawn and dusk. Jerkbaits and crankbaits get fast strikes from good ones; a minnow left to soak for a long time is how the real giants get caught.',
    rainbow:'Davidson River and Big Bear Lake are loaded with rainbows. A dry fly drifted without drag is the most fun, and a minnow left out longer finds the big ones.',
    channel:'Channel cats love smelly bait. Put cut bait out, be patient, and the longer it soaks the bigger the cat. Night is great.',
    crappie:'Crappie bite best when the light is low. Jigs and minnows both work; they school up, so if you catch one, cast right back.',
    smallmouth:'Smallmouth love clear, rocky water: New River is the place. Jigs and jerkbaits fished well catch the biggest bronzebacks.',
    reddrum:'Cape Hatteras Point is red drum heaven, and it is free. Cut bait or live mullet, soak it long, and fish at dusk for a bull red.',
    carp:'Carp are slow and heavy. Cut bait or worms, then wait. The biggest ones come after a long soak.',
    brown:'Browns are sneaky and bite best in low light. Fish Davidson River at dusk with a dry fly or a minnow, and give it time.',
    striper:'Stripers roam Lake Lanier, the Neuse River and Cape Hatteras. Low light is best; suckers and cut bait catch the monsters.',
    bluegill:'Everyone can catch bluegill, so this one comes down to luck and patience. Worms get lots of bites, and minnows find the bigger bulls.',
    walleye:'Walleye live in the New River and bite best at dusk and at night. Jigs and jerkbaits fished well, or a minnow left to soak.',
    bluefish:'Bluefish crash bait in the surf at Cape Hatteras in daylight. Cut bait and jerkbaits both work; they are fast and they fight.'}};

/* ---------- Clothes shop (cosmetic). ---------- */
D.ITEMS=[
 {id:'skin_1',slot:'skin',name:'Fair',price:0,c:{S:'#F2C9A0',s:'#D9A77A'}},
 {id:'skin_2',slot:'skin',name:'Tan',price:0,c:{S:'#D9A066',s:'#B6804A'}},
 {id:'skin_3',slot:'skin',name:'Brown',price:0,c:{S:'#A86A3C',s:'#80502A'}},
 {id:'skin_4',slot:'skin',name:'Deep',price:0,c:{S:'#6E3F23',s:'#4E2C18'}},
 {id:'hat_red',slot:'hat',name:'Red beanie',price:0,hat:'beanie',c:{R:'#D93A3A',W:'#F4F4F4',C:'#F0E6D2'}},
 {id:'hat_cap',slot:'hat',name:'Ball cap',price:150,hat:'cap',c:{R:'#2F7C9A',W:'#F4F4F4',C:'#F0E6D2',r:'#1D5468'}},
 {id:'hat_straw',slot:'hat',name:'Straw hat',price:400,hat:'straw',c:{R:'#E8D27A',W:'#F4F4F4',C:'#C9A850',r:'#C9A850'}},
 {id:'hat_bucket',slot:'hat',name:'Bucket hat',price:600,hat:'bucket',c:{R:'#6E8A5A',W:'#F4F4F4',C:'#4E6A3E',r:'#4E6A3E'}},
 {id:'hat_trapper',slot:'hat',name:'Trapper hat',price:1200,hat:'trapper',c:{R:'#6E4A2A',W:'#F4F4F4',C:'#E8DCC8'}},
 {id:'hat_captain',slot:'hat',name:'Captain\'s hat',price:8000,hat:'captain',c:{R:'#F4F4F4',W:'#F4F4F4',C:'#14294C',r:'#14294C',Y:'#FFC94A'}},
 {id:'hat_crown',slot:'hat',name:'Gold crown',price:100000,hat:'crown',c:{Y:'#FFC94A',y:'#C98A12',J:'#E5484D',U:'#3FA7F0'}},
 {id:'hat_champ',slot:'hat',name:'Champion cap',price:0,prize:true,hat:'champ',c:{B:'#3A78D8',Y:'#FFC94A',b:'#1D4A8C'}},
 {id:'hat_river',slot:'hat',name:'River Master cap',price:0,prize:true,hat:'champ',c:{B:'#2E7D3A',Y:'#FFC94A',b:'#1A4A22'}},
 {id:'hat_tide',slot:'hat',name:'Tide Master cap',price:0,prize:true,hat:'champ',c:{B:'#1E5AA8',Y:'#46D8D0',b:'#0E3060'}},
 {id:'hat_master',slot:'hat',name:'Master Angler crown',price:0,prize:true,hat:'crown',c:{Y:'#E8F6FF',y:'#8FB8D8',J:'#B07CFF',U:'#5CF08A'}},
 {id:'hat_dev',slot:'hat',name:'Dev crown',price:0,prize:true,dev:true,hat:'devcrown',c:{C:'#3CF0FF',Y:'#FFC94A',J:'#FF4D5E'}},
 {id:'hat_witch',slot:'hat',name:'Witch hat',price:400,event:'halloween',hat:'witch',c:{R:'#6A3A9A',r:'#4A2A6A',Y:'#FF9A1A'}},
 {id:'hat_santa',slot:'hat',name:'Santa hat',price:500,event:'christmas',hat:'santa',c:{R:'#D8202A',W:'#FFFFFF',r:'#B01820'}},
 {id:'hat_elf',slot:'hat',name:'Elf hat',price:400,event:'christmas',hat:'elf',c:{R:'#2E9A46',r:'#D8202A',Y:'#FFC94A'}},
 {id:'hat_antlers',slot:'hat',name:'Reindeer antlers',price:450,event:'christmas',hat:'antlers',c:{R:'#8A5A30',r:'#D8202A'}},
 {id:'hat_snowcap',slot:'hat',name:'Snowflake beanie',price:0,prize:true,hat:'beanie',c:{R:'#9CC8E4',W:'#FFFFFF',C:'#F4FBFF'}},
 {id:'hat_santa_gold',slot:'hat',name:'Santa\'s own hat',price:0,prize:true,hat:'santa',c:{R:'#B01820',W:'#FFE7A0',r:'#8A1018'}},
 {id:'hat_antlers_gold',slot:'hat',name:'Golden antlers',price:0,prize:true,hat:'antlers',c:{R:'#FFC94A',r:'#E5484D'}},
 {id:'hat_nutcracker',slot:'hat',name:'Nutcracker cap',price:0,prize:true,hat:'captain',c:{R:'#1B1B24',W:'#1B1B24',C:'#B8302A',r:'#14141C',Y:'#FFC94A'}},
 {id:'coat_gingerbread',slot:'coat',name:'Gingerbread jacket',price:0,prize:true,c:{O:'#A8642A',o:'#F4F4F4',G:'#E5484D'}},
 {id:'coat_snowcamo',slot:'coat',name:'Snow camo jacket',price:0,prize:true,c:{O:{cam:['#F4FBFF','#C8DCEC','#9CB4C8','#E2ECF4']},o:'#8A9AAA',G:'#5A6A7A'}},
 {id:'coat_ugly',slot:'coat',name:'Ugly Christmas sweater',price:0,prize:true,c:{O:{cam:['#E5484D','#2E9A46','#F4F4F4','#FFC94A']},o:'#2E7D3A',G:'#E5484D'}},
 {id:'coat_santa_gold',slot:'coat',name:'Santa\'s own suit',price:0,prize:true,c:{O:'#B01820',o:'#FFE7A0',G:'#FFC94A'}},
 {id:'pants_candy',slot:'pants',name:'Candy cane pants',price:0,prize:true,c:{P:{chk:['#E5484D','#F4F4F4']},p:'#B8302A'}},
 {id:'boots_elf',slot:'boots',name:'Elf boots',price:0,prize:true,c:{K:'#2E9A46',k:'#1E6A30'}},
 {id:'hat_pumpkin',slot:'hat',name:'Pumpkin head',price:650,event:'halloween',hat:'pumpkin',c:{R:'#F07A1A',k:'#2A1206',g:'#3A7A2A'}},
 {id:'hat_derby',slot:'hat',name:'Derby Champion cap',price:0,prize:true,hat:'champ',c:{B:'#C8302A',Y:'#FFC94A',b:'#7A1A16'}},
 {id:'hat_founder',slot:'hat',name:'Founder cap',price:0,prize:true,hat:'champ',c:{B:'#0A1530',Y:'#9FD3F2',b:'#14294C'}},
 /* gifts from the people of Harlow (you can't buy these) */
 {id:'hat_gus',slot:'hat',name:'Bait shop cap',price:0,prize:true,hat:'cap',c:{R:'#3A6E3A',W:'#F4F4F4',C:'#F0E6D2',r:'#FFC94A'}},
 {id:'hat_chef',slot:'hat',name:'Chef hat',price:0,prize:true,hat:'chef',c:{W:'#F4F4F4'}},
 {id:'hat_rex',slot:'hat',name:'Rex\'s lucky cap',price:0,prize:true,hat:'champ',c:{B:'#1B1B24',Y:'#E5484D',b:'#E5484D'}},
 {id:'hat_juno',slot:'hat',name:'Inventor goggles',price:0,prize:true,hat:'goggles',c:{R:'#6A4A2A',C:'#3A3E48',Y:'#9FD3F2'}},
 {id:'coat_harlow',slot:'coat',name:'Harlow windbreaker',price:0,prize:true,c:{O:'#2E7D5A',o:'#1E5A40',G:'#FFC94A'}},
 {id:'coat_lab',slot:'coat',name:'Lab coat',price:0,prize:true,c:{O:'#F4F4F4',o:'#C8D0D8',G:'#2B2F3A'}},
 {id:'coat_pea',slot:'coat',name:'Captain\'s peacoat',price:0,prize:true,c:{O:'#1E2C4A',o:'#141E34',G:'#FFC94A'}},
 {id:'pants_work',slot:'pants',name:'Work overalls',price:0,prize:true,c:{P:'#3A5A8A',p:'#2A4266'}},
 {id:'hat_keeper',slot:'hat',name:'Lighthouse keeper\'s cap',price:0,prize:true,hat:'captain',c:{R:'#1E2C4A',W:'#F4F4F4',C:'#8A2E2E',r:'#141E34',Y:'#FFC94A'}},
 {id:'hat_curator',slot:'hat',name:'Curator\'s top hat',price:0,prize:true,hat:'trapper',c:{R:'#1B1B24',W:'#F4F4F4',C:'#FFC94A'}},
 {id:'coat_fest',slot:'coat',name:'Harlow Days jacket',price:0,prize:true,c:{O:'#C8302A',o:'#F4F0E0',G:'#FFC94A'}},
 /* festival prizes */
 {id:'hat_earmuffs',slot:'hat',name:'Snowy trapper',price:0,prize:true,hat:'trapper',c:{R:'#9FD3F2',W:'#F4F4F4',C:'#F4F4F4'}},
 {id:'coat_winter',slot:'coat',name:'Winter Lights sweater',price:0,prize:true,c:{O:'#B8302A',o:'#2E7D3A',G:'#F4F4F4'}},
 {id:'hat_blossom',slot:'hat',name:'Blossom straw hat',price:0,prize:true,hat:'straw',c:{R:'#F6B4D0',W:'#F4F4F4',C:'#E08AB0',r:'#E08AB0'}},
 {id:'coat_slicker',slot:'coat',name:'Spring slicker',price:0,prize:true,c:{O:'#F0C030',o:'#C89A1A',G:'#2B2F3A'}},
 {id:'hat_harlow',slot:'hat',name:'Harlow Days cap',price:0,prize:true,hat:'cap',c:{R:'#C8302A',W:'#F4F4F4',C:'#F0E6D2',r:'#F4F0E0'}},
 {id:'coat_parade',slot:'coat',name:'Parade shirt',price:0,prize:true,c:{O:{chk:['#C8302A','#F4F0E0']},o:'#8E1E1A',G:'#2B2F3A'}},
 {id:'hat_bee',slot:'hat',name:'Beekeeper\'s straw hat',price:0,prize:true,hat:'straw',c:{R:'#E8D08A',W:'#F4F4F4',C:'#8A6A2A',r:'#C8A850'}},
 {id:'coat_hivis',slot:'coat',name:'Dam keeper\'s jacket',price:0,prize:true,c:{O:'#F08A1A',o:'#C86A0A',G:'#E8E8E8'}},
 {id:'hat_walt',slot:'hat',name:'Walt\'s fishing hat',price:0,prize:true,hat:'bucket',c:{R:'#6A7A4A',W:'#F4F4F4',C:'#4A5A34',r:'#FFC94A'}},
 {id:'hat_harvest',slot:'hat',name:'Harvest bucket hat',price:0,prize:true,hat:'bucket',c:{R:'#D8772A',W:'#F4F4F4',C:'#8A4A2A',r:'#8A4A2A'}},
 {id:'coat_flannel',slot:'coat',name:'Fish fry flannel',price:0,prize:true,c:{O:{chk:['#8A2E2E','#2A1A1A']},o:'#5C1E1E',G:'#2B2F3A'}},
 {id:'coat_orange',slot:'coat',name:'Orange parka',price:0,c:{O:'#E8732A',o:'#B5521A',G:'#2B2F3A'}},
 {id:'coat_dev',slot:'coat',name:'Dev jacket',price:0,prize:true,dev:true,c:{O:'#0E1322',o:'#3CF0FF',G:'#FFC94A'}},
 {id:'coat_vampire',slot:'coat',name:'Vampire cape',price:550,event:'halloween',c:{O:'#151018',o:'#8A1020',G:'#C8202A'}},
 {id:'coat_santa',slot:'coat',name:'Santa suit',price:600,event:'christmas',c:{O:'#D8202A',o:'#F4F4F4',G:'#1B1B24'}},
 {id:'coat_sweater',slot:'coat',name:'Christmas sweater',price:450,event:'christmas',c:{O:{chk:['#2E7D3A','#B8302A']},o:'#F4F4F4',G:'#F4F4F4'}},
 {id:'coat_elf',slot:'coat',name:'Elf tunic',price:400,event:'christmas',c:{O:'#2E9A46',o:'#1E6A30',G:'#FFC94A'}},
 {id:'coat_skeleton',slot:'coat',name:'Skeleton hoodie',price:450,event:'halloween',c:{O:'#1A1A22',o:'#E8E8E8',G:'#E8E8E8'}},
 {id:'coat_green',slot:'coat',name:'Fishing vest',price:200,c:{O:'#5E7F3A',o:'#3D5626',G:'#2B2F3A'}},
 {id:'coat_blue',slot:'coat',name:'Rain jacket',price:500,c:{O:'#2F7CD8',o:'#1D4F8C',G:'#2B2F3A'}},
 {id:'coat_hawaii',slot:'coat',name:'Aloha shirt',price:3000,c:{O:'#E04A6A',o:'#F0C040',G:'#2B2F3A'}},
 {id:'coat_camo',slot:'coat',name:'Camo jacket',price:4000,c:{O:{cam:['#4E6A3E','#6E8A5A','#3A4A2E','#8A7A4A']},o:'#2E3A22',G:'#2B2F3A'}},
 {id:'coat_gold',slot:'coat',name:'Gold jacket',price:60000,c:{O:'#FFC94A',o:'#C98A12',G:'#3A2200'}},
 {id:'pants_dev',slot:'pants',name:'Dev pants',price:0,prize:true,dev:true,c:{P:'#1B2234',p:'#3CF0FF'}},
 {id:'pants_navy',slot:'pants',name:'Navy pants',price:0,c:{P:'#2C3E66',p:'#1E2C4A'}},
 {id:'pants_tan',slot:'pants',name:'Khaki shorts',price:150,c:{P:'#C9B27A',p:'#9A8656'}},
 {id:'pants_waders',slot:'pants',name:'Waders',price:900,c:{P:'#5A6E4A',p:'#3E4E32'}},
 {id:'pants_red',slot:'pants',name:'Red snow pants',price:1500,c:{P:'#D93A3A',p:'#8E2430'}},
 {id:'boots_dev',slot:'boots',name:'Gold dev boots',price:0,prize:true,dev:true,c:{K:'#FFC94A',k:'#C98A12'}},
 {id:'boots_black',slot:'boots',name:'Black boots',price:0,c:{K:'#1B1B24',k:'#0A0A10'}},
 {id:'boots_rubber',slot:'boots',name:'Rubber boots',price:200,c:{K:'#E8C840',k:'#B89A20'}},
 {id:'boots_sandals',slot:'boots',name:'Sandals',price:300,c:{K:'#D9A77A',k:'#8A5A3A'}},
 {id:'boots_white',slot:'boots',name:'Deck boots',price:1200,c:{K:'#F4F4F4',k:'#B8C0C8'}},
 {id:'paint_red',slot:'paint',name:'Fire engine red',price:300,paint:{H:'#C8302A',h:'#E8574A',S:'#F4F4F4'}},
 {id:'paint_blue',slot:'paint',name:'Deep sea blue',price:300,paint:{H:'#1E4A8C',h:'#2F6AC0',S:'#F4F4F4'}},
 {id:'paint_green',slot:'paint',name:'Forest green',price:300,paint:{H:'#2E5A30',h:'#3F7A42',S:'#E8D27A'}},
 {id:'paint_white',slot:'paint',name:'Classic white',price:300,paint:{H:'#E8EEF4',h:'#FFFFFF',S:'#1E4A8C'}},
 {id:'paint_black',slot:'paint',name:'Midnight black',price:500,paint:{H:'#14161E',h:'#2A2E3A',S:'#E5484D'}},
 {id:'paint_camo',slot:'paint',name:'Duck camo',price:600,paint:{H:'#5A5A3A',h:'#7A6A4A',S:'#3A4A2A'}},
 {id:'paint_pink',slot:'paint',name:'Bubblegum pink',price:500,paint:{H:'#E86AA8',h:'#F49AC8',S:'#FFFFFF'}},
 {id:'paint_gold',slot:'paint',name:'Solid gold',price:6500,paint:{H:'#C99A1A',h:'#FFD04A',S:'#FFF2B0'}},
 {id:'paint_pumpkin',slot:'paint',name:'Pumpkin patch',price:500,event:'halloween',paint:{H:'#E8701A',h:'#FF9A3A',S:'#1A0E06'}},
 {id:'paint_haunted',slot:'paint',name:'Haunted purple',price:650,event:'halloween',paint:{H:'#3A1A5A',h:'#5A2A8A',S:'#5CF08A'}},
 {id:'paint_candy',slot:'paint',name:'Candy cane',price:600,event:'christmas',paint:{H:'#D8202A',h:'#F4F4F4',S:'#2E7D3A'}},
 {id:'paint_evergreen',slot:'paint',name:'Evergreen and gold',price:600,event:'christmas',paint:{H:'#1F5E34',h:'#2E7D46',S:'#FFC94A'}},
 {id:'paint_snow',slot:'paint',name:'Snowdrift white',price:0,prize:true,paint:{H:'#F4FBFF',h:'#C8DCEC',S:'#3FA7F0'}},
 {id:'paint_aurora',slot:'paint',name:'Northern lights',price:0,prize:true,paint:{H:'#14243E',h:'#2FD69A',S:'#B070F0'}},
 {id:'paint_sleigh',slot:'paint',name:'Santa\'s sleigh',price:0,prize:true,paint:{H:'#B01820',h:'#D8202A',S:'#FFC94A'}}
];
D.SLOTS=[{id:'hat',name:'HATS'},{id:'coat',name:'COATS'},{id:'pants',name:'PANTS'},{id:'boots',name:'BOOTS'},{id:'skin',name:'SKIN'}];
D.DEFAULT_OUTFIT={hat:'hat_red',coat:'coat_orange',pants:'pants_navy',boots:'boots_black',skin:'skin_1'};

/* ---------- Legends. Tiers and Season 1 presets. The server invents the rest. ---------- */
D.LEGEND_TIERS={findable:{odds:2000,name:'Findable'},rare:{odds:20000,name:'Rare'},epic:{odds:50000,name:'Epic'},mythic:{odds:100000,name:'Mythic'}};
D.LEGEND_DOUBLE_DAYS=14;
D.LEGEND_PRESETS=[
 {spot:'basslake',name:'Old Bucketmouth',species:'largemouth',tier:'findable',lb:25,bait:'minnow',period:'dawn',minWait:60,line:30,clue:'A bass as big as a bucket, seen rolling in the shallows at first light. Old-timers say it only takes a live minnow after a long, quiet wait.',colors:{b:'#2E4A24',d:'#1A2C14',bel:'#D8CC98',fin:'#24381C',spot:'#0C140A'}},
 {spot:'neuse',name:'The Neuse Ghost',species:'striper',tier:'findable',lb:52,bait:'sucker',period:'dusk',minWait:120,line:60,clue:'A pale striper as long as a canoe paddle, seen chasing shad up the Neuse at dusk. It only takes a whole sucker after a long wait.',colors:{b:'#A8B4C0',d:'#5E6874',bel:'#EEF2F5',fin:'#6E7884',spot:'#2A3038'}},
 {spot:'davidson',name:'Old Pisgah',species:'brown',tier:'findable',lb:26,bait:'fly',period:'dusk',minWait:0,line:30,clue:'A brown trout as long as your arm, living under the big boulder below the bridge. It rises once a day at dusk, and only to a dry fly that drifts perfectly.',colors:{b:'#B88A3A',d:'#6A4A1E',bel:'#F2DCA0',fin:'#8A6A2E',spot:'#3A1E10'}},
 {spot:'hatteras',name:'Old Hatteras',species:'reddrum',tier:'findable',lb:94,bait:'cut',period:'dusk',minWait:180,line:60,clue:'A bull red as old as the lighthouse, the size of the world record. It cruises the point at dusk and only takes cut bait that has soaked for three hours.',colors:{b:'#B8602A',d:'#7A3A16',bel:'#F0DCC0',fin:'#A0562A',spot:'#0A0A0A'}},
 {spot:'newriver',name:'Old Bronzeback',species:'smallmouth',tier:'findable',lb:11.5,bait:'crank',period:'dawn',minWait:0,line:30,clue:'The New River is older than the mountains around it, and so is this smallmouth. It only hits a crankbait worked just right at first light.',colors:{b:'#8A6A3A',d:'#4E3A1E',bel:'#E0CFA0',fin:'#6A5030',spot:'#2E2210'}},
 {spot:'farmpond',name:'Mudbelly',species:'channel',tier:'findable',lb:60,bait:'cut',period:'night',minWait:120,line:60,clue:'The farmer swears a catfish in the pond ate a duck. It only moves at night, when cut bait sits on the bottom for a couple of hours.',colors:{b:'#4A4036',d:'#2E2822',bel:'#C8B890',fin:'#3A3028',spot:'#1A1612'}},
 {spot:'lakefork',name:'The Texas Hog',species:'largemouth',tier:'findable',lb:28,bait:'sucker',period:'dusk',minWait:90,line:30,clue:'The biggest bass in Texas. It wants a big meal at dusk, nothing less than a whole sucker.',colors:{b:'#5A7A2E',d:'#36501C',bel:'#F0E8B0',fin:'#4A6626',spot:'#1E2C12'}},
 {spot:'harlemmeer',name:'The Subway Carp',species:'carp',tier:'findable',lb:70,bait:'cut',period:'day',minWait:60,line:60,clue:'A golden carp as long as a subway bench. Daytime only, and it ignores anything smaller than cut bait.',colors:{b:'#D8A030',d:'#9A6E18',bel:'#F8E8B0',fin:'#C08A20',spot:'#7A5410'}},
 {spot:'lochness',name:'Nessie\'s Shadow',species:'eel',tier:'rare',lb:60,bait:'cut',period:'night',minWait:240,line:60,clue:'Something long and dark has lived in the loch for a very long time. Deep night, cut bait, and a wait of hours.',colors:{b:'#243A34',d:'#121E1A',bel:'#5A7A6E',fin:'#1A2C26',spot:'#0A1410'}},
 {spot:'superior',name:'The Iron Sturgeon',species:'lakesturgeon',tier:'rare',lb:320,bait:'sucker',period:'night',minWait:600,line:150,clue:'A gray sturgeon over 300 lb, spotted under the ice by a diver who never went back. Suckers, deep night, and a wait of ten hours.',colors:{b:'#5A6066',d:'#34393E',bel:'#B8BCC0',fin:'#484E54',spot:'#9AA0A6'}},
 {spot:'everglades',name:'The Swamp King',species:'muskie',tier:'rare',lb:90,bait:'mullet',period:'dusk',minWait:300,line:150,clue:'A monster muskie that escaped from an old aquarium and grew huge in the swamp. It hunts mullet at dusk and never bites early.',colors:{b:'#3E5A2A',d:'#243818',bel:'#C8D0A0',fin:'#6A4A20',spot:'#1A2A10'}},
 {spot:'okeechobee',name:'Big Mama',species:'largemouth',tier:'findable',lb:24,bait:'minnow',period:'dawn',minWait:45,line:30,clue:'The biggest bass in the Big O. Dawn, a live minnow, and a little patience.',colors:{b:'#4E6E30',d:'#2E4420',bel:'#E8E0A8',fin:'#3E5A28',spot:'#182410'}},
 {spot:'mississippi',name:'Old Scar',species:'bluecat',tier:'rare',lb:180,bait:'sucker',period:'night',minWait:480,line:150,clue:'A blue catfish with a scar from a barge propeller. It eats suckers in the dark after eight quiet hours.',colors:{b:'#4A5A6A',d:'#2C3844',bel:'#D0D8E0',fin:'#3A4854',spot:'#1A2430'}},
 {spot:'keysflats',name:'The Silver Ghost',species:'tarpon',tier:'rare',lb:320,bait:'mullet',period:'dawn',minWait:300,line:150,clue:'A tarpon so bright it hurts to look at. Dawn on the flats, live mullet, and a long wait.',colors:{b:'#D8E0E8',d:'#98A4B0',bel:'#FFFFFF',fin:'#B8C4D0',spot:'#F0F4F8'}},
 {spot:'gulfreefs',name:'The Wreck Keeper',species:'goliath',tier:'rare',lb:800,bait:'mullet',period:'night',minWait:480,line:400,clue:'A goliath grouper that owns a sunken shrimp boat. Night, live mullet, big-game line, and hours of patience.',colors:{b:'#6E5A3A',d:'#443622',bel:'#C8B890',fin:'#5A4A2E',spot:'#2A2214'}},
 {spot:'columbia',name:'The River Dragon',species:'whitesturgeon',tier:'rare',lb:1300,bait:'sucker',period:'night',minWait:720,line:400,clue:'A white sturgeon older than the dam. Night, suckers, twelve hours, and line that could tow a truck.',colors:{b:'#8A8A80',d:'#5A5A52',bel:'#E8E8E0',fin:'#6E6E66',spot:'#C8C8C0'}},
 {spot:'kenai',name:'The Kenai King',species:'chinook',tier:'rare',lb:110,bait:'cut',period:'dawn',minWait:240,line:150,clue:'A king salmon bigger than the world record. First light on the Kenai, cut bait, and a few hours.',colors:{b:'#B04840',d:'#742C28',bel:'#E8C8B0',fin:'#8A3A30',spot:'#4A1C18'}},
 {spot:'kona',name:'The Kona Ghost',species:'marlin',tier:'rare',lb:2100,bait:'lure',period:'day',minWait:360,line:1000,clue:'A pure-white blue marlin over 2,000 lb. It follows the lures at midday after a long troll and only the heaviest line holds it.',colors:{b:'#E8F0F4',d:'#B0C0CC',bel:'#FFFFFF',fin:'#C8D8E4',spot:'#D8E8F0'}},
 {spot:'openpacific',name:'The Blue Emperor',species:'bluefin',tier:'rare',lb:1200,bait:'lure',period:'dawn',minWait:300,line:1000,clue:'A bluefin tuna the size of a car. Dawn strikes only, after a five-hour troll.',colors:{b:'#1E3A6E',d:'#0E1E3E',bel:'#D8E4F0',fin:'#F0C040',spot:'#4A6AA0'}},
 {spot:'rionegro',name:'The Arapaima Queen',species:'arapaima',tier:'rare',lb:600,bait:'sucker',period:'night',minWait:480,line:400,clue:'A 600 lb arapaima that only shows up in the flooded forest at night. Live suckers and eight hours of jungle dark.',colors:{b:'#3A4A3E',d:'#1E2A22',bel:'#D84A3A',fin:'#2A3A2E',spot:'#E86A4A'}},
 {spot:'floodedforest',name:'Grandfather Redtail',species:'redtail',tier:'findable',lb:160,bait:'cut',period:'night',minWait:240,line:150,clue:'A redtail catfish older than the village. Night, cut bait, four hours.',colors:{b:'#3A3A3A',d:'#1E1E1E',bel:'#E8E0C8',fin:'#D83A2A',spot:'#2A2A2A'}},
 {spot:'victoria',name:'Mputa the Giant',species:'nileperch',tier:'rare',lb:560,bait:'sucker',period:'dusk',minWait:360,line:400,clue:'A Nile perch the fishermen named. It hunts at dusk after six hours, and only live bait will do.',colors:{b:'#7A8A90',d:'#4A585E',bel:'#E0E8EC',fin:'#5A6A70',spot:'#2A3438'}},
 {spot:'zambezi',name:'The Striped Devil',species:'tigerfish',tier:'findable',lb:85,bait:'cut',period:'day',minWait:90,line:60,clue:'A tigerfish with teeth like nails. It hits cut bait in full daylight.',colors:{b:'#D8C060',d:'#9A8838',bel:'#F8F0C0',fin:'#E05A2A',spot:'#2A2010'}},
 {spot:'ebro',name:'El Monstruo',species:'wels',tier:'rare',lb:360,bait:'sucker',period:'night',minWait:600,line:400,clue:'A wels catfish longer than the boat. Deep night, a live sucker, and ten hours of silence.',colors:{b:'#2E3A2A',d:'#182018',bel:'#C8C8A0',fin:'#242E20',spot:'#0C120A'}},
 {spot:'mongolia',name:'The River Wolf',species:'taimen',tier:'rare',lb:280,bait:'sucker',period:'dusk',minWait:360,line:400,clue:'A taimen the herders call the river wolf. Dusk, a live sucker, and six hours.',colors:{b:'#8A5A3A',d:'#563622',bel:'#E8D0B0',fin:'#D84A2A',spot:'#2A1A10'}},
 {spot:'thaipark',name:'The Golden Buddha',species:'siamesecarp',tier:'findable',lb:340,bait:'cut',period:'day',minWait:240,line:150,clue:'A giant carp with golden scales. Daytime, cut bait, four hours.',colors:{b:'#E0B030',d:'#A07818',bel:'#F8EAB0',fin:'#C89020',spot:'#7A5410'}},
 {spot:'biwa',name:'The Biwa Record',species:'largemouth',tier:'findable',lb:26,bait:'minnow',period:'dawn',minWait:60,line:30,clue:'A bass that would beat the world record. Dawn on Lake Biwa, a live minnow.',colors:{b:'#4E6E3A',d:'#2E4424',bel:'#E8E8C0',fin:'#3E5A30',spot:'#182410'}},
 {spot:'murray',name:'The Old Man of the Murray',species:'murraycod',tier:'rare',lb:300,bait:'sucker',period:'night',minWait:480,line:400,clue:'A Murray cod the size of a man. Night, live bait, eight hours under the red gums.',colors:{b:'#4A6A3A',d:'#2A4020',bel:'#E8E0A8',fin:'#3A5A2E',spot:'#D8C860'}},
 {spot:'gbr',name:'The Reef Bull',species:'gt',tier:'rare',lb:210,bait:'mullet',period:'day',minWait:240,line:400,clue:'A giant trevally that bullies sharks. Midday on the reef, live mullet, four hours.',colors:{b:'#C8D0D8',d:'#8A949E',bel:'#F8F8F8',fin:'#5A6470',spot:'#2A3038'}},
 {spot:'greenland',name:'The Ice Queen',species:'char',tier:'rare',lb:45,bait:'minnow',period:'dawn',minWait:180,line:60,clue:'An Arctic char with a belly like fire. Dawn under the ice edge, a live minnow, three hours.',colors:{b:'#4A5A6E',d:'#2A3644',bel:'#F05A2A',fin:'#F0E8E0',spot:'#F8D8C8'}},
 {spot:'mariana',name:'Megalodon',species:'megalodon',tier:'epic',lb:62000,bait:'deepbait',period:'night',minWait:960,line:1000,clue:'Sailors near Guam swear a shadow longer than their ship passed under them in the night. Whatever lives at the bottom of the Mariana Trench only rises for a deep-drop rig left down a very, very long time.',colors:{b:'#4A5C70',d:'#26323F',bel:'#EAEEF1',fin:'#36485A',spot:'#0C1218'}},
 {spot:'shannon',name:'Old Ciaran',species:'pike',tier:'rare',lb:52,bait:'sucker',period:'dusk',minWait:300,line:60,clue:'A pike as long as a man that has haunted the reeds of Lough Derg for fifty years. Locals say it only eats whole fish at dusk.',colors:{b:'#4A6A3A',d:'#2A3E20',bel:'#E0DCB0',fin:'#6A5A2A',spot:'#D8D490'}},
 {spot:'danube',name:'The Danube Dragon',species:'wels',tier:'rare',lb:400,bait:'sucker',period:'night',minWait:600,line:400,clue:'A wels catfish that has been pulling boats around since before the bridges were built. It feeds only in the dark, and it is patient.',colors:{b:'#3A3A2A',d:'#1E1E14',bel:'#C8C0A0',fin:'#2A2A1E',spot:'#14140C'}},
 {spot:'lofoten',name:'The Skrei King',species:'cod',tier:'rare',lb:150,bait:'squid',period:'dawn',minWait:360,line:150,clue:'The biggest cod in the Norwegian Sea comes to the Lofoten fjords to spawn. Fishermen see it at first light, nosing a squid on the bottom.',colors:{b:'#7A6A4A',d:'#4A3E26',bel:'#EEE8D8',fin:'#5A4E34',spot:'#3A3020'}},
 {spot:'baikal',name:'Grandfather Taimen',species:'taimen',tier:'rare',lb:200,bait:'sucker',period:'dusk',minWait:480,line:400,clue:'A red-finned taimen older than the village, cruising under the clear ice. Drop a whole sucker and wait until dusk.',colors:{b:'#8A3A2A',d:'#4A1A10',bel:'#E8C8B0',fin:'#C83A20',spot:'#2A0E08'}},
 {spot:'kaveri',name:'The Golden King',species:'mahseer',tier:'rare',lb:130,bait:'sucker',period:'dawn',minWait:360,line:150,clue:'A golden mahseer with scales as big as coins, guarding the deepest pool. It wakes at dawn, and only a big bait left a long time will tempt it.',colors:{b:'#E0A82A',d:'#9A6A12',bel:'#FFF0C0',fin:'#E06A2A',spot:'#6A4A0A'}},
 {spot:'tokyobay',name:'The Edo Ghost',species:'suzuki',tier:'findable',lb:32,bait:'minnow',period:'night',minWait:120,line:60,clue:'A silver sea bass as long as a sword, seen under the bridge lights at night. It only takes a live minnow left out a long time.',colors:{b:'#C8D0D8',d:'#6A7480',bel:'#F4F6F8',fin:'#8A949E',spot:'#3A424C'}},
 {spot:'congo',name:'Mbenga',species:'goliathtiger',tier:'rare',lb:154,bait:'cut',period:'day',minWait:360,line:150,clue:'The water monster of the Congo. Fishermen call it Mbenga and say it can bite a man in half. It strikes cut bait in daylight after a long wait.',colors:{b:'#A0A8A0',d:'#3A423A',bel:'#E8EDE8',fin:'#C83A2A',spot:'#1A201A'}},
 {spot:'nasser',name:'The Pharaoh',species:'nileperch',tier:'rare',lb:420,bait:'sucker',period:'night',minWait:480,line:400,clue:'A Nile perch big enough to swallow a goat, hunting the drowned temples under Lake Nasser after dark.',colors:{b:'#B8A060',d:'#6A5A2A',bel:'#F0E6C0',fin:'#8A7A3A',spot:'#3A2E10'}},
 {spot:'arcticdeep',name:'The Leviathan',species:'greenlandshark',tier:'mythic',lb:3400,bait:'deepbait',period:'night',minWait:900,line:1000,clue:'A Greenland shark over 3,000 lb, born before the first ship crossed the Atlantic. Night, a deep-drop rig, fifteen hours, and the heaviest line made.',colors:{b:'#3A3E48',d:'#1E2028',bel:'#8A8E98',fin:'#2E323C',spot:'#5A5E68'}},
 {spot:'rosssea',name:'The Abyss King',species:'toothfish',tier:'mythic',lb:420,bait:'deepbait',period:'night',minWait:720,line:1000,clue:'A giant toothfish from the deepest, coldest water on Earth. Polar night, a deep-drop rig, twelve hours.',colors:{b:'#2A2E3A',d:'#14161E',bel:'#9AA0B0',fin:'#1E222C',spot:'#6A7088'}},
 {spot:'lakeofthewoods',name:'The Walleye Mayor',species:'walleye',tier:'findable',lb:26,bait:'minnow',period:'dusk',minWait:90,line:30,clue:'The town says the biggest walleye in the lake runs the place. Dusk, a minnow, an hour and a half.',colors:{b:'#C8A848',d:'#8A7028',bel:'#F8F0D0',fin:'#A88838',spot:'#5A4818'}},
 {spot:'millelacs',name:'Thunderjaw',species:'muskie',tier:'rare',lb:72,bait:'sucker',period:'dusk',minWait:360,line:150,clue:'A muskie that broke every rod in the bait shop. Dusk, a sucker, six hours.',colors:{b:'#5A5A3A',d:'#363622',bel:'#E0DCB8',fin:'#6A4A28',spot:'#2A2A14'}},
 {spot:'winnebago',name:'Grandmother Sturgeon',species:'lakesturgeon',tier:'rare',lb:280,bait:'sucker',period:'night',minWait:600,line:150,clue:'The oldest sturgeon in Winnebago. Night, suckers, ten hours.',colors:{b:'#6A6E62',d:'#44483E',bel:'#D0D0C0',fin:'#565A50',spot:'#B8BAA8'}},
 {spot:'gulfofalaska',name:'The Barn Door',species:'halibut',tier:'rare',lb:560,bait:'deepbait',period:'day',minWait:480,line:400,clue:'A halibut as wide as a barn door. Daytime, a deep-drop rig, eight hours on the bottom.',colors:{b:'#4A4A3A',d:'#2A2A20',bel:'#F0F0E8',fin:'#3A3A2E',spot:'#6A6A58'}}
];

/* ---------- Season prizes and misc constants. ---------- */
/* Fish index rewards: catch every freshwater fish, every saltwater fish, then every fish in the game. */
D.INDEX_REWARDS=[
 {id:'fresh',name:'Every freshwater fish',coins:50000,item:'hat_river'},
 {id:'salt',name:'Every saltwater fish',coins:100000,item:'hat_tide'},
 {id:'all',name:'Every fish in the game',coins:1000000,item:'hat_master'}
];
D.SEASON_PRIZES=[25000,15000,8000];
D.SEASON_PRIZE_TOP10=2000;
D.VARIANT_MULT={golden:10,albino:5};
D.GOLDEN_P=0.002; D.ALBINO_P=0.0053;
D.TRADE_COOLDOWN_H=24;
D.STICKERS=[{id:'noway',text:'No way!'},{id:'lucky',text:'Lucky!'},{id:'huge',text:'HUGE'},{id:'gg',text:'GG'},{id:'jealous',text:'Jealous'},{id:'wow',text:'Wow'},{id:'legend',text:'Legend'},{id:'fire',text:'On fire'}];
D.REPORT_REASONS=[{id:'name',text:'Bad username'},{id:'realname',text:'Uses a real name'},{id:'cheat',text:'Cheating'},{id:'scam',text:'Trade scam'},{id:'other',text:'Other'}];

/* ---------- Lookups and the shared math. ---------- */
/* Things the iPhone app 1.1 has never heard of (it carries its own copy of this file). The server hides them from that
   app, so it can't crash: a new spot shows as a nearby older spot, a new boat as the mega yacht, new-lure lines are hidden. */
/* What the iPhone app 1.2 (and a web page left open since before the December 2026 update) has never heard of. The server shows such a
   copy an older fish in place of a new one (species: new fish -> the fish it is shown as) and leaves the new clothes and paints out
   of what it is told, so it cannot crash. A copy of the game says which version it is in the x-client-info header (js/net.js). */
D.APP13={species:{peppermintperch:'perch',snowtrout:'rainbow',rudolphgar:'longnosegar'},
  items:['hat_santa','hat_elf','hat_antlers','hat_snowcap','hat_santa_gold','hat_antlers_gold','hat_nutcracker','coat_gingerbread','coat_snowcamo','coat_ugly','coat_santa_gold','pants_candy','boots_elf','paint_aurora','paint_sleigh','hat_gus','hat_chef','hat_rex','hat_juno','coat_harlow','coat_lab','coat_pea','pants_work','hat_keeper','hat_curator','coat_fest','hat_earmuffs','coat_winter','hat_blossom','coat_slicker','hat_harlow','coat_parade','hat_bee','coat_hivis','hat_walt','hat_harvest','coat_flannel','coat_santa','coat_sweater','coat_elf','paint_candy','paint_evergreen','paint_snow']};
D.APP12={spots:['santeecooper','toledobend','champlain','erie','salmonriver','thousandislands','kentuckylake','atchafalaya','islamorada','bocagrande','homer','fraser','cabo','tay','kariba','maryriver'],
  baits:['popper','walker','frog','buzz','spinnerbait','spinner','plastic','swimbait','spoon','bucktail','saltpopper','paddletail'],gear:['superyacht']};
D.SP_BY_ID={}; D.ALL_SPECIES.forEach(function(s){ D.SP_BY_ID[s.id]=s; });
D.SPOT_BY_ID={}; D.SPOTS.forEach(function(s){ D.SPOT_BY_ID[s.id]=s; });
D.REGION_BY_ID={}; D.REGIONS.forEach(function(r){ D.REGION_BY_ID[r.id]=r; });
/* Fish are worth 40% less, so everything you buy costs less too (except hard lures, which cost what they do in real life).
   Prices are rounded to tidy numbers. */
D.PRICE_MULT=0.75;  // shops: 25% below the original prices
D.TICKET_MULT=0.6;  // map tickets: 40% below, the same cut as fish
D.tidyPrice=function(x,mult){ if(!x) return 0; var v=x*(mult||D.PRICE_MULT), step=v<100?5:v<1000?10:v<10000?50:v<100000?500:5000; return Math.max(step,Math.round(v/step)*step); };
D.BAITS.forEach(function(b){ if(!b.uses&&!b.fixed) b.price=D.tidyPrice(b.price); });
D.GEAR.forEach(function(g){ if(!g.fixed) g.price=D.tidyPrice(g.price); }); // fixed: priced on purpose, no discount
/* rods and reels cost a little more (about 25%) */
D.ROD_REEL_MULT=1.25;
D.GEAR.forEach(function(g){ if(g.kind==='rod'||g.kind==='reel'){ var v=g.price*D.ROD_REEL_MULT, step=v<100?5:v<1000?10:50; g.price=Math.round(v/step)*step; } });
D.ITEMS.forEach(function(i){ i.price=D.tidyPrice(i.price); });
D.REGIONS.forEach(function(r){ r.ticket=D.tidyPrice(r.ticket,D.TICKET_MULT); });
D.BAIT_BY_ID={}; D.BAITS.forEach(function(b){ D.BAIT_BY_ID[b.id]=b; });
D.GEAR_BY_ID={}; D.GEAR.forEach(function(g){ D.GEAR_BY_ID[g.id]=g; });
D.BOATS=D.GEAR.filter(function(g){ return g.kind==='boat'&&!g.secret; }); // the Dev Flagship is never in the shop
D.boatPerk=function(boatId,spot){ var b=D.GEAR_BY_ID[boatId]; if(!b) return 1; var p=b.perk||{}; return p.all||p[spot.water]||(spot.region==='arctic'||spot.region==='southern'?p.polar:0)||1; };
D.ITEM_BY_ID={}; D.ITEMS.forEach(function(i){ D.ITEM_BY_ID[i.id]=i; });
D.spotSpecies=function(spotId){ return S.filter(function(s){ return s.spots[spotId]>0; }); };
D.speciesWeights=function(spotId,bait,minutes,period,smallOnly){
  return S.concat(D.EVENT_SPECIES.filter(function(e){ return D.eventOn(e.event); })).map(function(s){
    var w=(s.spots[spotId]||0)*(s.baits[bait]||0);
    if(smallOnly&&!s.small) w=0;
    if(minutes<s.minWait) w=0;
    else if(s.maxWait&&minutes>s.maxWait) w*=Math.exp(-(minutes-s.maxWait)/s.maxWait);
    if(period) w*=D.ACT_PROFILES[s.act][period];
    return {sp:s,w:w};
  });
};
D.sizeCap=function(minutes,bait){ var b=D.BAIT_BY_ID[bait]; return (0.12+0.88*(1-Math.exp(-minutes/b.tau)))*b.capMax; };
/* The same roll the server makes, for the simulator. rnd() gives numbers in [0,1). */
D.rollCatch=function(rnd,spotId,bait,minutes,period,smallOnly){
  var list=D.speciesWeights(spotId,bait,minutes,period,smallOnly), total=0; list.forEach(function(x){ total+=x.w; });
  if(total<=0) return null;
  var pick=rnd()*total, chosen=null;
  for(var i=0;i<list.length;i++){ var x=list[i]; if(x.w<=0) continue; chosen=x; pick-=x.w; if(pick<=0) break; }
  var s=chosen.sp, b=D.BAIT_BY_ID[bait], A=1-Math.exp(-minutes/b.tau), cap=(0.12+0.88*A)*b.capMax;
  var prime=period==='dawn'||period==='dusk';
  var u=rnd(), bonus=rnd()<(0.03+0.12*A)*(prime?2:1), v=rnd();
  var f=bonus?cap*(0.75+0.25*v):cap*Math.pow(u,1.25);
  var lb=Math.round((s.min+(s.max-s.min)*f)*16)/16, inches=Math.round(s.k*Math.cbrt(lb)*4)/4;
  var vr=rnd(), variant=null; if(vr<D.GOLDEN_P) variant='golden'; else if(vr<D.ALBINO_P) variant='albino';
  return {id:s.id,lb:lb,inches:inches,bonus:bonus,variant:variant};
};
/* How good the fish are at each spot: the coin value of an average catch there (sizes skew small), sorted into 5 levels for the map key. */
D.FISH_TIERS=[
 {id:1,name:'Small fish',min:0,color:'#8FA3BF'},
 {id:2,name:'Good fish',min:150,color:'#4FB8FF'},
 {id:3,name:'Great fish',min:500,color:'#B07CFF'},
 {id:4,name:'Trophy fish',min:2000,color:'#FF9F3A'},
 {id:5,name:'Monster fish',min:8000,color:'#FF4D6D'}
];
/* the cut-offs follow fish prices, so cheaper fish don't knock spots down a colour on the map */
D.FISH_TIERS.forEach(function(t){ t.min=Math.round(t.min*D.VALUE_MULT); });
D.spotValue=function(spotId){ if(D._sv&&D._sv[spotId]!=null) return D._sv[spotId]; D._sv=D._sv||{}; var tw=0,tv=0;
  D.SPECIES.forEach(function(sp){ var w=(sp.spots||{})[spotId]||0; if(!w||sp.protected) return; tw+=w; tv+=w*(sp.min+(sp.max-sp.min)*0.3)*sp.rate; });
  return (D._sv[spotId]=tw?Math.round(tv/tw):0); };
/* Bait stats for the shop bars: how fast bites come (1-5), how good the fish it catches are (same 5 levels as the map key), and where it works. */
D.baitStats=function(id){ D._bs=D._bs||{}; if(D._bs[id]) return D._bs[id]; var b=D.BAIT_BY_ID[id], tw=0, tv=0;
  D.SPECIES.forEach(function(sp){ var w=(sp.baits||{})[id]||0; if(!w||sp.protected) return; var top=sp.min+(sp.max-sp.min)*b.capMax; tw+=w; tv+=w*(sp.min+(top-sp.min)*0.35)*sp.rate; });
  var v=tw?tv/tw:0, tier=D.FISH_TIERS[0]; D.FISH_TIERS.forEach(function(x){ if(v>=x.min) tier=x; });
  var m=b.biteMean, speed=m<=2?5:m<=15?4:m<=60?3:m<=150?2:1;
  var methods=Object.keys(D.METHOD_BAITS).filter(function(k){ return D.METHOD_BAITS[k].indexOf(id)>=0; });
  return (D._bs[id]={speed:speed,wait:m,tier:tier,value:Math.round(v),methods:methods,active:!!(D.BAIT_BY_ID[id]&&D.BAIT_BY_ID[id].play)}); };
D.indexSection=function(kind){ D._isec=D._isec||{}; if(D._isec[kind]) return D._isec[kind];
  return (D._isec[kind]=D.SPECIES.filter(function(sp){ if(kind==='all') return true; return Object.keys(sp.spots).some(function(k){ var s=D.SPOT_BY_ID[k]; return sp.spots[k]>0&&s&&(kind==='fresh'?s.water==='fresh':s.water!=='fresh'); }); })); };
D.spotTier=function(spotId){ var v=D.spotValue(spotId), t=D.FISH_TIERS[0]; D.FISH_TIERS.forEach(function(x){ if(v>=x.min) t=x; }); return t; };
D.fishValue=function(id,lb,variant){ var s=D.SP_BY_ID[id]; if(!s||s.protected) return 0; return Math.max(1,Math.round(lb*s.rate*(D.VARIANT_MULT[variant]||1))); };
D.biteMinutes=function(rnd,spotId,bait,comfort,smallOnly){
  var b=D.BAIT_BY_ID[bait], first=Infinity;
  S.forEach(function(s){ if((!smallOnly||s.small)&&(s.spots[spotId]||0)*(s.baits[bait]||0)>0) first=Math.min(first,s.minWait); });
  if(first===Infinity) return Infinity;
  return Math.max(b.minBite,first)-Math.log(1-rnd())*b.biteMean*(comfort?0.75:1);
};
D.fmtDuration=function(min){
  if(min<1) return Math.max(0,Math.round(min*60))+'s';
  if(min<60) return Math.floor(min)+'m';
  if(min<1440){ var h=Math.floor(min/60), m=Math.floor(min%60); return m?h+'h '+m+'m':h+'h'; }
  var d=Math.floor(min/1440), hh=Math.floor((min%1440)/60); return hh?d+'d '+hh+'h':d+'d';
};
D.fmtClock=function(sec){
  sec=Math.max(0,Math.floor(sec));
  var d=Math.floor(sec/86400), h=Math.floor(sec%86400/3600), m=Math.floor(sec%3600/60), s=sec%60, p=function(n){ return String(n).padStart(2,'0'); };
  return (d?d+'d ':'')+p(h)+':'+p(m)+':'+p(s);
};
D.fmtWeight=function(lb){
  if(lb>=100) return Math.round(lb).toLocaleString('en-US')+' lb';
  var oz=Math.round(lb*16), p=Math.floor(oz/16), o=oz%16;
  if(p===0) return o+' oz'; if(o===0) return p+' lb'; return p+' lb '+o+' oz';
};
D.money=function(n){ return '$'+Number(n).toLocaleString('en-US'); };

if(typeof module!=='undefined'&&module.exports) module.exports=D; else root.OC=D;
})(typeof window!=='undefined'?window:this);
