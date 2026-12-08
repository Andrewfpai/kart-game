KART RACER - HOW TO START
=========================

What is in this folder
  start-server.bat   double-click this to start (game server + internet link)
  server.js          the server program (runs the party rooms)
  public\            the game itself (index.html + the 3D engine in public\lib)

1. First time only: install Node.js
   - Open https://nodejs.org and download the "LTS" version.
   - Install it with the normal settings (just keep clicking Next).

2. First time only: set up cpolar (the internet link for friends)
   a. Make an account at https://www.cpolar.com and install the Windows version.
   b. Stop cpolar from starting by itself when the PC turns on:
      - Press Windows key + R, type  services.msc  and press Enter.
      - Find "cpolar" in the list and double-click it.
      - Startup type (启动类型): choose Manual (手动).
      - Click Stop (停止), then OK.
   c. Connect cpolar to your account:
      - On the cpolar website, open 验证 (Auth) and copy your token.
      - Press Windows key + R, type  cmd  and press Enter.
      - Type:  cpolar authtoken PASTE-YOUR-TOKEN-HERE   and press Enter.

3. Every time you play
   - Double-click start-server.bat
   - Two black windows open:
       "Kart Racer server"        the game server
       "internet link for friends" shows a line like
           Forwarding  https://xxxxxx.r12.cpolar.top -> http://localhost:8080
     Send your friends that https:// link (it changes each time).
   - If Windows asks about the firewall, click "Allow access".
   - Your browser opens the game at http://localhost:8080
   - When you finish: close both black windows. Nothing keeps running.

4. Playing
   - Solo: Solo > choose a map > race.
   - Multiplayer (you host): Multiplayer > your name > "Through my PC server" > Host a party
     > tell friends the code > choose the map > Start race.
   - Friends: open your https:// link > Multiplayer > their name > type the code > Join party.

Controls: W/S or arrows = drive, A/D = steer, Space/Shift = drift,
          E = boost, Q = use item, R = back to last checkpoint, M = sound on/off,
          Esc = open the menu while racing (pauses a solo race)
          N   = music on / off
          F   = show FPS (frames per second)
          Hold S (brake) while using a banana = drop it behind you

GAME MODES (Solo -> pick a mode)
  Single race  - one race on the map you pick
  Grand Prix   - 3 to 12 races in a row, points after each race, podium at the end
                 (pick the maps in order, or press "Random maps"; empty slots are random)
  Time Trial   - just you, no bots, no item boxes. Race your ghost: a replay of your best whole race (all 3 laps)
  Bots: Easy / Normal / Hard (not used in Time Trial)
  In a party, the host picks the mode, difficulty and Grand Prix maps in the lobby.

GRAPHICS (title screen, or Esc menu while racing)
  Very Low - default. Smoothest: smaller picture, simple round shadows.
  Low      - full-size picture, simple shadows.
  Medium   - soft shadows, smooth edges, sky with clouds.
  High     - shiny karts, glowing boost flames, sharper shadows. Needs a strong PC.
  Your choice is saved in this browser. Press F to see FPS and compare.

REALISTIC LOOK (every map)
  Every map now has a photo sky, real lighting and photo textures:
    Sunny Circuit  - asphalt, mowed lawn, 3D grass, leafy trees
    Figure Eight   - cloudy golden-hour sky, concrete bridge
    Coaster Park   - blue cloudy sky, trees and a turning ferris wheel
    Toy Room       - wooden floor, fabric rug and bed blanket, wooden desk, painted walls, a window with real sky
    Sky Islands    - rocky floating islands with grass and trees, soft clouds and a sea of clouds below
    Spiral Tower   - stone towers, warm sunset sky
    Ice Cave       - snow, clear cracked ice road, snowy pine trees, snowy mountains, an ice tunnel
    Volcano Escape - red smoky sky, volcanic rock with glowing cracks, flowing lava, smoking volcanoes
    Wall-Ride Tube - metal tube with glowing lights, stars and the Milky Way, the Earth
    Jungle Expedition - see below
  The karts are realistic go-karts on every map (tube frame, slick tyres, driver in a helmet).
  The pictures are in the folder public\assets - keep that folder next to index.html.
  Photo skies and textures: Poly Haven (polyhaven.com) and ambientCG (ambientcg.com), free CC0 licence.
  Lava, ice, pine branches, clouds, stars and the Earth are drawn by a small script (no outside pictures).

JUNGLE EXPEDITION (new map)
  Big jumps and drops: a leap over a river canyon, a 20 m cliff you drive off, a cliff-road jump.
  Three places where the road splits, each one different - pick a path:
    1) Temple ruins (short, simple):  Temple steps (a little hop)  or  Jungle trail
    2) Cave or cliff (long):          Cave (dark tunnel with lanterns)  or  Cliff jump (climb high, then fly down)
    3) River (3 ways):                Rope bridge  or  Big jump (straight over the river)  or  River ford (through the water)
  The roads drift apart slowly, so the splits are easy to steer into.
  Just before each split a message lists the roads from left to right, and a wooden sign
  with arrows stands where the roads part. You can even cross the thin grass between two
  roads while they are still close together and level.
  Making your own: in index.html each map can have 0, 1, 2 or 3 forks ("forks:[...]"),
  and each fork can have 2 or 3 roads ("routes:[...]") with their own side offset ("off"),
  heights ("h"), jumps, gaps, a cave or a bridge.


STORM GAUNTLET (new map) - a night race in a big storm by the sea. It gets wilder every lap!
  - Old town: start between lit houses, shops, cafes and parked cars, under bunting and swinging lamps.
  - Cliff road: the road is wet and shiny. Waves crash over the sea wall, and the wind pushes you sideways: steer into it (watch the orange wind sock). Look out for the striped barrel rolling across (a sign warns you).
  - Hurricane flight: drive off the lighthouse cliff and grow wings. Fly through the gold rings for a boost. Lightning strikes near the rings: a RED ring warns you, so get out of it!
  - PLUNGE into the shipwreck: you dive straight into the sea and swim THROUGH a sunken ship, past the cabins and the cargo hold. Follow the glowing arrows. On the way out a whale swims across ("Whale ahead!"); bump it and you slow down.
  - BREACH onto the oil docks: you burst out of the water like a dolphin and fly onto the docks. Black patches with a rainbow shine are oil: very slippery. Two cranes swing containers across the road, so time it!
  - Lightning hairpins: climb two tight hairpins past a viewpoint, a shrine and the church to the finish flags.
  - Lap 1 is calm, lap 2 stormy, lap 3 is the peak: more rain, bigger waves, more spray and more lightning.

ROAD SURFACES AND WEATHER (used on Storm Gauntlet)
  - Wet road (dark and shiny): less grip, drifts slide longer.
  - Oil (black, rainbow shine): very slippery for a moment, the back of the kart swings out. Steer the other way, or drive round it.
  - Ice (pale blue): very slippery. Brake early, steer gently.
  - Gravel and mud: slower and bumpy. Mud splashes your camera.
  - Crosswind (a wind sign pops up): gusts push you sideways. Steer into the wind. It never slows you down.
  - A small sign above your speed shows which surface you are on.
  - Lightning lights up the whole track, and thunder shakes the camera. Rain hits the camera lens, and water splashes over it when you dive in or come out.
  - Plunge and breach: on some tracks your plane dives straight into the sea and becomes a submarine (PLUNGE!), and later shoots out of the water and opens its wings (BREACH!). You keep your speed.
  - Wind in the sky: arrows at the screen edge show the gusts, steer against them.
  - Moving obstacles (whale, crane loads, rolling barrel) knock you and slow you a little. They never trap you.

CAMERAS AND GHOST
  - Press C to change the camera: Chase (normal), Far chase, Cockpit (you sit in the kart: your hands turn the wheel, a rev light fills up as you speed up and turns blue when you boost; you see your wings when you fly and the glass dome under water), Bumper (very low at the front).
  - Hold B to look behind you. On a phone use the Cam and Back buttons.
  - In the menu (Esc) you can turn on a small rear-view mirror at the top of the screen (off at first, it costs a little speed on slow computers).
  - Ghost: in every solo race (Single race and Grand Prix) your best race on each track is saved as a see-through ghost kart. Next time it drives your best line, shows as a dashed blue ring on the minimap, and after each lap a sign says how far ahead (-) or behind (+) you are. It never bumps you and is not in the positions. Turn it off in the menu (Ghost: off). No ghost in party races.

FLY & DIVE ZONES (new mechanic) + SKY & SEA (test map)
  On some tracks the road ends at a glowing gate. Drive through it and your kart transforms!
  - FLY (blue gate, "✈ FLY"): wings fold out and you fly.
      Up arrow / W = climb, Down arrow / S = dive, Left / Right = turn. You keep flying forward by yourself.
      Fly through the gold rings for a boost. Hit rings in a row for a bigger boost (RING x2, x3...).
      Diving makes you faster. The drift key does a barrel roll (a quick sideways dodge).
  - DIVE (sea-green gate, "⚓ DIVE"): your kart becomes a submarine.
      Up = rise, Down = dive, Left / Right = turn.
      Swim through the aqua bubble rings and the bubble current to go faster. Keep out of the kelp: it slows you down.
      The drift key does a propeller dash.
  - At the end you land, or come up out of the water, at full speed.
  - Items: shields and turbos work in a zone. Rockets, bananas and oil wait until you are back on the road, then fire by themselves (a banana is dropped behind you).
  - Press R in a zone to go back a few metres, still transformed.
  - On a phone: gas = climb, brake = dive.
  SKY & SEA: a short lap on a grassy headland. Ramp off a cliff and fly over a sea bay between white cliffs and sea stacks, land on the cliff top, then dive into a lagoon full of kelp and come up a sandy ramp.

15 NEW MAPS (each in its own file: public\maps\<name>.js, pictures in public\assets\<name>\)

  SAVANNA SUNSET (new map)
    A red dirt road through golden grass at sunset. Every kart kicks up dust behind it.
    - The start straight: a herd of zebras, wildebeest and giraffes runs beside you.
    - The kopje: the road climbs a rocky hill on the east side and you fly off the end. Keep it straight!
    - The baobab (north side): the road splits in two. The RIGHT road goes straight THROUGH the hollow
      trunk of a giant baobab tree (a short dark tunnel). The LEFT road goes around the tree. Both are about as fast.
    - Look out for the watering hole with elephants, termite mounds and a safari jeep by the start.

  RED ROCK CANYON (new map)
    A red desert road between giant flat-topped mesas and rock towers.
    - The start straight goes under a natural rock arch.
    - On the east side the road climbs onto a mesa, then drops 9 m off the edge.
    - On the north side you race through a slot canyon: smooth red rock walls 30 m high, just wider than the road.
    - The west side splits into 3 roads (left to right):
        Cave arch    - a tunnel through the rock, with sun beams falling through holes in the roof
        Dry riverbed - flat and fast, but tumbleweeds roll back and forth across it. Hit one and you
                       bounce and slow down.
        Mesa jump    - climbs 9 m onto a mesa, then jumps off the end
    - Watch out: tumbleweeds also blow across the open desert, and an old windmill turns near the start.

  AUTUMN LAKE (new map)
    A red and gold forest round a calm lake, with leaves falling everywhere.
    Fast karts kick up leaves behind them.
    Two places where the road splits:
      1) The water mill (short and simple):
           Round the mill - past the turning water wheel
           Mill shed      - under a wooden roof
      2) Crossing the lake (3 ways), left to right:
           Shore road      - goes round the tip of the lake, on dry land
           Stepping stones - a low causeway through the water with little bumps that make you hop
           Covered bridge  - a red wooden bridge with a roof, over the deepest water
    A sign shows which road is which, and so does the message just before each split.
    Look out for: the jetty and the rowing boat on the lake, the mist over the water, and the
    mill's water wheel turning under its wooden water chute.

  CLIFFSIDE COAST (new map)
    You start high on the cliffs. The sea is on your right, far below, behind a low stone wall.
    Look out for the lighthouse with its turning light, the sailing boats and the seagulls.
    The road drops down to the beach, and there it splits:
      - Beach sand (right): a sandy track along the beach. The soft sand slows you down a little.
      - Pier jump (left): drive out onto the wooden pier, over the sea, and jump off the end onto the sand.
        It is quicker if you land it. If you jump short, you fall into the sea.
    A wooden sign shows which road is which. After the beach, the road climbs back up to the cliffs.

  ALPINE PASS (new map)
    Climb five rows of hairpin bends up the mountain. You can see the road above and below you.
    Steel guard rails line the road. A red cable car rides up to the big snowy peak in the middle.
    At the summit (the "ALPENPASS 2104 m" sign) the road splits into 3. Pick one:
      Ridge road (left)     - high along the edge, with a big drop beside you
      Ski jump (middle)     - up a wooden ski-jump ramp, then fly ~50 m down into the gully
      Summit tunnel (right) - through the rock, lit by lanterns
    Then race down the long, fast sweeping bends on the west side. Good for drifting.
    Tip: the hairpins are tight. Brake or drift early, or you'll hit the rails.

  HARBOUR DOCKS (new map)
    A container port by the sea:
    - Drive under a giant crane: the start of the east side passes between its legs.
    - Then climb the south pier and JUMP across the water channel. Go fast: the arrows on the road boost you.
    - In the middle there's a mobile crane swinging a container across the road. It swings low in the middle of the road and high at the sides. Time it, or you'll spin out.
    - Next, drive up a ramp onto the deck of the car carrier "Blue Heron", across the ship, and back down to the quay.
    - At the north-west you pick a road:
        Quayside       - wide and open, along the water.
        Container maze - between tall walls of stacked containers.
    Watch for the gulls, the tugboat and the big ships far out at sea.

  ROOFTOP RUN (reworked)
    You race on the roofs of tall buildings, high above a busy city, and right through some of them.
    - Inside the buildings:
        Office floor (NIMBUS AIR, floor 14): desks, screens, glass panels and big windows. At the far end a red sign says MIND THE DROP: you shoot out of the building and fall 8 m onto a lower roof.
        Shopping mall (SKYLINE GALLERIA): a tall hall with a glass roof, two floors of shops (made-up names), escalators, plants and banners.
        Car park (SKYPARK): a half spiral that climbs 6 m past parked cars and striped columns, then out onto the roof.
    - Three gap jumps over the streets. Keep your speed up or you fall and lose time.
    - One split, pick a road:
        Glass skyway: a glass tunnel with steel arches and a glass floor, so you see straight down to the street.
        Billboard ramp: a jump over an alley, past a giant "KART RACER" billboard.
    - On the roofs: air-con units, water tanks, blinking antennas, a helipad and billboards (made-up brands).
    Look out: the screen gets a little brighter indoors, like your eyes adjusting. Falling off a roof or missing a jump puts you back on the road.

  CONSTRUCTION SITE (new map)
    A busy building site: gravel roads, dirt piles, excavators (one is digging), dump trucks, cement mixers,
    site cabins, stacked containers, concrete foundations with steel rods sticking up, and two tower cranes.
    - Two concrete jump ramps fly you over dug trenches. Hit them fast.
    - THE CRANE: on the west side a crane swings a bundle of red steel beams across the road.
      The yellow-black stripes on the road and a warning sign show where. Time it, or you get knocked
      into a spin.
    - THE 3-WAY SPLIT on the north straight (a yellow sign shows which road is which):
        Scaffold ramp        - climb onto a wooden deck held up by scaffolding, 6 m up, then come back down
        Through the building - straight through the ground floor of a half-built concrete block (lamps inside)
        Dirt bumps           - three dirt bumps that throw you into the air
    The roads drift apart slowly, so the split is easy to steer into.

  STEELWORKS (new map)
    You race through a steel plant. The lap is about 1.4 km, a bit longer than the other maps.
    - The big hall: right after the start you drive into a huge factory hall. It is darker inside, so your eyes adjust,
      just like in a real building. It has glowing furnaces, steel columns, skylights in the roof, and a yellow crane that moves overhead.
    - Conveyor belts: the black belts with white arrows (yellow and black edges) MOVE. Drive on them and they push you
      faster, like a boost pad that lasts as long as you stay on the belt. There is one in the hall and one on the long
      straight before the finish.
    - Molten steel: you cross a glowing orange channel of melted steel on a raised bridge. Steam rises from it.
    - Pipe bridge: the road climbs 9 m high over a rack of big pipes.
    - The split (near the end), 2 roads:
        Left  - Furnace hall: a long, dark building with small furnaces glowing along the wall.
        Right - Gantry walkway: a steel deck on blue steel legs, 5 m up in the air.
      A sign at the split and a message tell you which road is which. The roads split gently.
    - Around you: brick chimneys and cooling towers with smoke, storage tanks, ore piles, a railway with ore wagons,
      oil drums, forklifts, stacks of steel beams and coils, and floodlight towers.

  NEON CITY (night)
    It's night and it's raining. The streets are wet and shiny, and the puddles and lamp light reflect on the road.
    Tall buildings have lit windows and glowing shop fronts. The neon signs use made-up names: Volt Gym, Jazz Club, Hotel Orbit and more.
    Part of the main road is a highway flyover, about 8 m above the street.
    On the long north straight the road splits three ways (a lit sign shows which is which):
      - Flyover: climbs 7 m on a concrete bridge with glowing blue edges.
      - Alley: straight down the middle, between the bridge pillars and the subway wall.
      - Subway: a covered concrete tunnel ("METRO 7") with lights in the ceiling.
    Look out for: steam rising from street vents, parked cars, red lights blinking on the tallest towers.

  KITCHEN RUSH (new map)
    The karts are tiny (the counter is 16 m tall for them).
    - Start on the kitchen floor. A ramp takes you up onto the counter.
    - The gas hob: two burners sit right on the road. They flash light blue, then shoot a blue flame that throws your kart into the air. Drive round them, or time it.
    - The sink: a ramp jumps you over the steel sink basin. Too slow, and you fall in and lose time.
    - The split: "Cutting board" (left, past chopped carrots and a knife) or "Around the plates" (right, past stacks of plates).
    - Then a long ramp down past the fridge, back to the floor, round the kitchen table with its fruit bowl and ceiling fan.
    Look out for: the window with a real sky, the dripping tap, the steaming kettle, the toaster, the wall clock (it shows your real time).
    Food brands are made up: Crunchy Stars cereal, Moo Valley milk, Sunny Beans, Hill Leaf tea.

  DESERT TEMPLE (new map)
    A hot, sunny desert with golden dunes, a giant step pyramid with a gold cap,
    obelisks with carved signs, old temple ruins, market stalls and an oasis with palm trees.
    The road is an old stone causeway made of big sandstone blocks.
    - Climb the dune ridge on the east side and jump the deep sand pit. Keep your speed.
    - On the north side the road splits (the sign shows which way is which):
        Temple tunnel - into a temple carved in the cliff (pylons, columns, a gold sun disc).
                        A huge boulder rolls through the tunnel behind you. If it catches you, you spin out.
        Dune jumps    - three sand dunes in a row. Hit each crest fast and fly.
    - Watch out: "Rolling boulder!" means it is coming.

  CASTLE SIEGE (new map)
    The start straight runs through a medieval town: houses, market stalls and street torches.
    Then you race to the castle. Just before the moat the road splits:
      - Drawbridge: a stone ramp, then the wooden drawbridge. Every 16 seconds the bridge is
        pulled up by its chains (a "Drawbridge rising!" message warns you first). When it is up,
        the moat is a gap: hit the ramp at full speed and you fly over it. Too slow = a splash.
      - Moat ford: down into the moat and through shallow water, then in by the small side gate.
        Always safe.
    Inside the walls you race round the keep, then out of the north gate over a stone causeway.

  HAUNTED HOLLOW (night map)
  - The hook is ghosts. Some float slowly from side to side across the road. If one goes through you, you get a chill: you slow down and wobble ("Boo!"). Watch them and pass when they're on the other side.
  - The chapel hill: the road climbs a hill and then ends at a small jump. You fly off the edge and land below.
  - One 3-way split. A wooden sign shows the names, left to right:
    - Crypt: a dark stone tunnel with lanterns.
    - Graveyard path: straight through the gravestones. One ghost haunts this road.
    - Bell-tower jump: climbs 7 m, then you fly off a ramp.
  - Lanterns light the cobblestone road. Even at night you can see where to go.
  - Look for: the chapel with lit windows, bats around its spire, pumpkins by the road, ground fog, dead trees, and an iron fence round the churchyard.

  CORAL REEF TUNNEL (underwater)
  - The whole race is under the sea. Sunlight comes down in moving light shafts, and the bright net of light (caustics) dances on the sand and the road.
  - Three glass tunnels on white steel ribs, lit along the floor. You can see the reef and the fish through the glass.
  - Coral reefs everywhere:
    - branching, table, brain and fan corals, and tube sponges;
    - swaying kelp forests and sea grass;
    - schools of fish swimming in loops;
    - manta rays flapping overhead;
    - a sea turtle.
  - Bubble vents (glowing blue grates with bubbles rising) give you a boost.
  - The big jump: a ramp launches you over a dark trench. A broken sunken ship rises out of the sand on both sides. Hit the bubble vent before it, or you fall in.
  - Lanterns along both road edges show where the road goes in the blue haze.

WALL-RIDE TUBE (upgraded)
  WALL-RIDE TUBE (upgraded)
    The tube now changes as you race:
      Steel with glowing ring gates, glass where you can see space, steel with slits to peek out,
      and a waterslide where flowing water pushes you faster.
    Outside you can see:
      a big moon below, the Earth, a ringed planet, a turning space station,
      a cargo ship and an asteroid field.
    The tube splits in two, twice. Stay in the LEFT or RIGHT half of the tube just before the split to pick your tube:
      1) Sky deck (glass, best view)  or  Reactor (steel with glowing red slits)
      2) Water chute (water pushes you)  or  Neon run (each neon gate gives you a push)
    A message shows which side is which just before each split.

PICTURE CREDITS FOR THE NEW MAPS (Poly Haven, CC0 - names of the photos used)
  Savanna Sunset: plains_sunset withered_grass red_dirt_mud_01 rock_boulder_dry bark_brown_01
  Red Rock Canyon: 
  Autumn Lake: 
  Cliffside Coast: 
  Alpine Pass: 
  Harbour Docks: sky_sunny kloofendal_48d_partly_cloudy_puresky container_side concrete_floor_02 corrugated_iron_02 rusty_painted_metal rusty_metal_02
  Rooftop Run: 
  Construction Site: 
  Steelworks: 
  Neon City: rooftop_night asphalt_04 pavement_02 concrete_tile_facade
  Kitchen Rush: 
  Desert Temple: kloofendal_43d_clear_puresky sand_01 sandstone_blocks_08 sandstone_blocks_04 large_sandstone_blocks_01 old_sandstone_02
  Castle Siege: 
  Haunted Hollow: moonlit_golf cobblestone_floor_01 brown_mud_leaves_01 rock_pitted_mossy mossy_stone_wall dark_wooden_planks
  Coral Reef Tunnel: aerial_beach_01 rock_tile_floor coral_stone_wall coral_fort_wall_01 old_planks_02
  Anything else (facades, signs, labels, lava, clouds, stars...) is drawn by small scripts. All brand names are made up.

