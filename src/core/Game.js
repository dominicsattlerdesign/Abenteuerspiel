import * as THREE from 'three';
import { clearAtmosphere } from '../systems/Atmosphere.js';
import { Input } from './Input.js';
import { CameraRig } from './CameraRig.js';
import { World } from '../systems/World.js';
import { Player } from '../entities/Player.js';
import { EnemyManager } from '../systems/EnemyManager.js';
import { Effects } from '../systems/Effects.js';
import { Projectiles } from '../systems/Projectiles.js';
import { Companions } from '../entities/Companion.js';
import { executeSkill } from '../systems/Skills.js';
import { ClassFx } from '../systems/ClassFx.js';
import { SpellFx } from '../systems/SpellFx.js';
import { Breakables } from '../systems/Breakables.js';
import { HIT_LAYERS, FX_LEVELS } from '../data/vfx.js';
import { Hud } from '../ui/Hud.js';
import { CharacterCreation } from '../ui/CharacterCreation.js';
import { InventoryScreen } from '../ui/InventoryScreen.js';
import { SkillTreeScreen } from '../ui/SkillTreeScreen.js';
import { SkillObjects } from '../systems/SkillObjects.js';
import { Audio } from '../systems/Audio.js';
import { familyOfModel } from '../data/items.js';

/** Klang beim Anlegen: Metall klirrt, Leder knarzt, Stoff raschelt */
function equipSound(it) {
  const m = it.modelId || '', fam = familyOfModel(m);
  if (['sword', 'axe', 'mace', 'shield'].includes(fam)) return 'equipMetal';
  if (fam === 'bow' || it.klasse?.[0] === 'ranger') return 'equipLeather';
  if (/^knight_/.test(m)) return m.endsWith('_0') ? (it.slot === 'body' ? 'equipCloth' : 'equipLeather') : 'equipMetal';
  return 'equipCloth';
}
import { Music } from '../systems/Music.js';
import { MUSIC } from '../data/music.js';
import { DIFFICULTY, DIFFICULTY_ORDER, UI_SCALE } from '../data/settings.js';
import { UiScale } from '../systems/UiScale.js';
import { Mobile, DESKTOP } from '../systems/Mobile.js';
import { INPUT_MODES, INPUT_MODE_ORDER } from '../data/input.js';
import { attackPower } from '../data/scaling.js';
import { FocusNav } from '../ui/FocusNav.js';
import { PostFX } from '../systems/PostFX.js';
import { GRAPHICS, GRAPHICS_ORDER, AUTO_GRAPHICS, BENCHMARK, BLOB_SHADOWS } from '../data/graphics.js';
import { BlobShadows } from '../systems/BlobShadows.js';
import { Quality } from '../systems/Quality.js';
import { DetailBudget } from '../systems/DetailBudget.js';
import { LightBudget } from '../systems/LightBudget.js';
import { setTreeRenderer } from '../systems/Trees.js';
import { LEVELS, ENEMY_XP, enemyXp } from '../data/progression.js';
import { Afterimages } from '../systems/Afterimages.js';
import { Loot } from '../systems/Loot.js';
import { RARITIES, SHOP, INVENTORY } from '../data/items.js';
import { FAINT, CREATION_PORTRAIT, CREATION_VIEW, CAMERA } from '../data/config.js';
import { NPC_TALK, HEAD_LOOK, DIALOG_MOODS, QUEST_MOOD } from '../data/heroDetail.js';
import { AREAS, VILLAGE, doorOf, GEBIETE, gebietById, gebietOffen, bedingungText, WORLD_HOME, AREA_LEVELS } from '../data/areas.js';
import { Quests } from '../systems/Quests.js';
import { QuestDialog } from '../ui/QuestDialog.js';
import { QUESTS, QUEST_GIVERS } from '../data/quests.js';
import { iconHtml } from '../ui/Icons.js';
import { Settings } from '../systems/Settings.js';
import { TREE_RULES } from '../data/skilltree.js';
import { buildVillage } from '../systems/VillageBuilder.js';
import { Settlement } from '../systems/Settlement.js';
import { Rescue } from '../systems/Rescue.js';
import { Services } from '../systems/Services.js';
import { Board } from '../systems/Board.js';
import { Encounters } from '../systems/Encounters.js';
import { JOB_BOARD } from '../data/village.js';
import { VillageLife, PuffSystem } from '../systems/VillageLife.js';
import { Interior } from '../systems/Interior.js';
import { TAVERN_TIPS } from '../data/interiors.js';
import { CLASSES } from '../data/classes.js';
import { CLASS_NAMES, CLASS_LOOK_DEFAULTS } from '../data/heroes.js';

/** Eingabe ohne Tasten (Figur steht still, z. B. im Boss-Intro) */
const NO_INPUT = { move: { x: 0, y: 0 }, pressed: () => false, held: () => false };

/** Schilder über den Haustüren (nur Häuser, in denen jemand etwas anbietet) */
const DOOR_SIGNS = {
  smithy: ':smith: Schmiede', witch: ':potion_life: Hexenhütte', tavern: ':tavern: Taverne',
  elder: ':person: Oma Linde', barn: ':crate: Lagerhaus',
  forester: ':cls_ranger: Försterhaus', herbal: ':mushroom: Kräuterhütte', bazaar: ':camel: Basar', observatory: ':telescope: Sternwarte', desertforge: ':hammer: Wüstenschmiede',
  berghuette: ':compass: Berghütte', kristall: ':el_frost: Kristallwerkstatt', fischer: ':fishing: Fischerhütte',
};
import { Portal } from '../entities/Portal.js';
import { Chest } from '../entities/Chest.js';
import { placeAreaHouses, houseCleared } from '../systems/AreaHouses.js';
import { HOUSE_RULES, houseZone, housesIn } from '../data/areaHouses.js';
import { shopStock as makeShopStock, furify } from '../systems/Items.js';
import { BRAND, TITLE_SCREEN } from '../data/brand.js';
import { SeeThrough } from '../systems/SeeThrough.js';
import { SaveGame } from '../systems/SaveGame.js';
import { setGate } from '../systems/ForestBuilder.js';
import { loadArea, loadedArea } from '../systems/AreaLoader.js';
import { BOSS } from '../data/boss.js';
import { SANDBOSS } from '../data/sandboss.js';
import { generateItem } from '../systems/Items.js';
import { COLD } from '../data/cold.js';
import { buildCharacter } from '../entities/PlayerModel.js';
import { npcDef, npcColors, RESCUE_NPCS } from '../data/npcs.js';
import { FOREST, zoneAt, forestPathX } from '../data/forest.js';
import { WAYPOINT_LIST, waypointById, arrivalAt, START_WAYPOINTS, firstWaypointOf } from '../data/waypoints.js';
import { buildWaypointStone, setWaypointLit, updateWaypointStone } from '../systems/Waypoints.js';
import { MapData } from '../systems/MapData.js';
import { MapScreen } from '../ui/MapScreen.js';
import { WorldMapScreen, worldAreas } from '../ui/WorldMapScreen.js';
import { buildTravelStation } from '../entities/TravelStation.js';

/** Vorschaubilder der Gebiete (assets/areas/<name>.jpg) */
const AREA_PREVIEWS = Object.fromEntries(Object.entries(
  import.meta.glob('../../assets/areas/*.jpg', { eager: true, query: '?url', import: 'default' }))
  .map(([k, v]) => [k.split('/').pop().replace('.jpg', ''), v]));
import { Minimap } from '../ui/Minimap.js';
import { MenuScreen } from '../ui/MenuScreen.js';
import { TouchControls } from '../ui/TouchControls.js';
import { TOUCH } from '../data/touch.js';
import { ShopScreen } from '../ui/ShopScreen.js';
import { needsText } from '../systems/Loadout.js';
import { Stats } from '../systems/Stats.js';
import { AttackFx } from '../systems/AttackFx.js';
import { FEEL, HIT_STOP_MAX, DEBUG_SLOWMO, SHAKE_LEVELS } from '../data/attacks.js';

/**
 * Hauptklasse: Renderer, Szene, Spielschleife.
 * Zustände:
 *   'title'   Titelbildschirm (Weiterspielen / Neues Spiel)
 *   'create'  Charaktererstellung
 *   'play'    Spielen
 *   'travel'  Überblendung beim Reisen zwischen Dorf und Funkelwald
 *   'inventory' | 'skills' | 'shop' | 'menu'   Menüs (Spiel pausiert)
 */
export class Game {
  constructor(container, hudRoot) {
    // Kantenglättung macht bei Nachbearbeitung der Composer (MSAA/FXAA); ohne Nachbearbeitung der Renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: !Quality.g.post, powerPreference: 'high-performance' });
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.info.autoReset = false; // Draw Calls aller Passes zusammenzählen (Debug-Anzeige)
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // Filmischer Farbverlauf: satte Farben, weichere Lichter
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.rig = new CameraRig();
    // Nachbearbeitung (Bloom, Kontaktschatten, Vignette, Kantenglättung) je nach Grafikstufe
    this.postfx = new PostFX(this.renderer, this.scene, this.rig.camera);
    this.postfx.setLevel(Quality.id);
    this.perf = { slow: 0 };
    // Erster Start: Grafikstufe per kurzem Leistungstest im Spiel bestimmen (src/data/graphics.js → BENCHMARK)
    if (!GRAPHICS[Settings.get('graphics')]) this.bench = { t: 0, frames: 0, round: 0, dir: 0 };
    setTreeRenderer(this.renderer);              // für die Baum-Tafeln (Impostors) in der Ferne
    this.lightBudget = new LightBudget(this.scene);
    this.debug = /[?&]debug/.test(location.search);
    addEventListener('keydown', (e) => {
      if (e.code === 'F3') { this.debug = !this.debug; e.preventDefault(); }
      // F9 im Debug-Modus: Gegner-Galerie öffnen
      if (e.code === 'F9' && this.debug && !this.gallery) location.search = '?galerie&debug';
      // F8 im Debug-Modus: Render-Debug (Effekte einzeln abschalten, src/debug/RenderDebug.js)
      if (e.code === 'F8' && this.debug) this.loadRenderDebug().then((d) => d.toggle());
      // F7 im Debug-Modus: Zeitlupe 25 % an/aus (Angriffe genau ansehen)
      if (e.code === 'F9' && this.debug) Stats.toggle();
      if (e.code === 'F7' && this.debug) { this.debugSlow = !this.debugSlow; this.hud.toast(this.debugSlow ? 'Zeitlupe 25 %' : 'Zeitlupe aus'); }
    });
    this.input = new Input(this.renderer.domElement);
    this.world = new World(this.scene, 'village');
    this.player = new Player(this.scene);
    this.attackFx = new AttackFx(this);
    this.hud = new Hud(hudRoot);
    this.effects = new Effects(this.scene, this.rig.camera, hudRoot);
    // Treffergefühl: Hit Stop (Spiel friert kurz ein), Zeitlupe (Debug: 25 %, Sprung-Stampfer: am höchsten Punkt)
    this.hitStop = 0;
    this._camT = new THREE.Vector3();
    this.stats = Stats; Stats.load();
    this.debugSlow = /[?&]zeitlupe/.test(location.search);
    this._slow = null;
    // Staubwölkchen beim Laufen/Ausweichen (weiche Cartoon-Puffs, nicht leuchtend)
    this.dust = new PuffSystem(this.scene, 160);
    this._dustT = 0; this._dustLast = new THREE.Vector3();
    this.afterimages = new Afterimages(this.scene); this._ghostN = 0; this._ghostT = 0;
    this.enemies = new EnemyManager(this.scene, this.world, this.effects);
    this.projectiles = new Projectiles(this.scene, this);
    this.companions = new Companions(this.scene, this);
    this.skillObjects = new SkillObjects(this.scene, this);
    this.classFx = new ClassFx(this);   // Effekte der Klassen-Angriffe
    this.spellFx = new SpellFx(this);   // Zauber in Schichten: Flug, Einschlag, Nachwirkung (src/data/vfx.js)
    this.breakables = new Breakables(this);   // Fässer, Kisten, Töpfe, Zäune, Statuen (src/data/breakables.js)
    this.enemies.breakables = this.breakables;
    this.enemies.spellFx = this.spellFx;
    this.enemies.distort = (at, r, s) => this.postfx.distort(at, r, s);
    this.audio = new Audio();
    this.music = new Music(this.audio);
    FocusNav.onMove = () => this.audio.play('nav'); // leises Ticken beim Menü-Navigieren
    this.loot = new Loot(this.scene, this, hudRoot);
    this.enemies.onDefeat = (e) => this._enemyDefeated(e);
    this.enemies.onCampCleared = (id) => { (this.quest.clearedCamps ||= {})[id] = Date.now(); };
    this.enemies.onBossEvent = (ev) => this._bossEvent(ev);
    this.enemies.sound = (n, vol) => this.audio.play(n, vol);
    const closeMenu = () => { this.state = 'play'; this.hud.root.classList.remove('hidden-hud'); };
    this.inventoryScreen = new InventoryScreen(hudRoot, this.input, this.hud, {
      onChange: () => this._equipmentChanged(),
      onDrop: (item) => this.loot.dropItem(item, this.player.position),
      onClose: closeMenu,
      onTab: () => this._openMenu('skills'),
      canSell: () => this.world.areaId === 'village', // verkaufen nur im Dorf
    });
    this.skillTreeScreen = new SkillTreeScreen(hudRoot, this.input, this.hud, {
      onChange: () => this._equipmentChanged(),
      onClose: closeMenu,
      onTab: () => this._openMenu('inventory'),
      sound: (n) => this.audio.play(n),
    });
    this.shopScreen = new ShopScreen(hudRoot, this.input, this.hud, {
      onChange: () => this._equipmentChanged(),
      onClose: closeMenu,
      sound: (n) => this.audio.play(n),
    });
    this.menu = new MenuScreen(hudRoot, this.input, this.hud);
    this.touchUi = new TouchControls(hudRoot, this);   // Touch-Tasten (nur sichtbar bei Touch)
    this._closeMenu = closeMenu;
    this.input.onDeviceChange = (d) => { this.hud.setDevice(d); this._updateCreationHint(); };

    this.clock = new THREE.Clock();
    this.time = 0;
    this.faintTimer = 0;

    // Spielstand-Daten außerhalb der Figur
    this.stash = new Array(SHOP.stashSize).fill(null);   // Lagertruhe
    this.shopStock = [];                                 // Angebot des Schmieds
    this.quest = { talkedToElder: false, bossDefeated: false, log: {} };
    this.quests = new Quests(this);
    this.settlement = new Settlement(this);   // gerettete Bewohner, Bauplätze, Baustufen (Teil E)
    this.rescue = new Rescue(this);           // Gefangene in den Gebieten befreien
    this.enemies.rescue = this.rescue;        // Eisblöcke zerschlagen (Rescue.hitArea)
    this.enemies.loot = this.loot;            // eingefrorene Truhen auftauen (Loot.hitArea)
    this.services = new Services(this);       // Dienste der neuen Bewohner (Läden, Tränke, Schmiede …)
    this.board = new Board(this);             // Auftragstafel + Kopfgelder
    this.encounters = new Encounters(this);   // Wanderer, Späher … und der Händlerwagen in Not
    this.questDialog = new QuestDialog(hudRoot, this.input, this.hud);
    {   // Im Gespräch lächelt die Spielfigur freundlich, danach wieder neutral (HeroDetail.js FaceRig)
      const qd = this.questDialog, open = qd.open.bind(qd), close = qd.close.bind(qd);
      qd.open = (o) => { this.player?.emote('dialog'); return open(o); };
      qd.close = () => { this.player?.parts?.anim?.face?.express(null); return close(); };
    }
    this._questLater = {};
    this.villageDefs = VILLAGE.buildings; this.doorOf = doorOf;
    this.villageSpots = { paul: VILLAGE.paul, konrad: VILLAGE.konrad, travelStation: VILLAGE.travelStation, board: { x: JOB_BOARD.x, z: JOB_BOARD.z + 1.2 } };
    this.areaNpcs = [];          // Leute in den Gebieten (z. B. am Handelsposten der Glutsand-Weiten)
    this.postStock = [];         // Ware der Händlerin am Handelsposten
    this.mountStock = [];        // Pelzware von Händler Gunnar am Bergposten (Frostzinnen)
    this.townPortalPos = null;  // wo im Wald das Rückkehr-Portal steht
    this.waypoints = [...START_WAYPOINTS]; // aktivierte Wegsteine (Schnellreise)
    this.areasUnlocked = new Set();        // freigeschaltete Gebiete der Weltkarte (Status 'gesperrt' → offen)
    this.areasSeen = new Set();            // auf der Weltkarte schon gesehen (sonst zieht dort beim Öffnen der Nebel ab)
    this.lastWaypoint = 'dorf';  // hier wacht man nach einer Ohnmacht auf
    this.waypointStones = [];
    this.portals = []; this.interactables = []; this.village = null;
    this.mapData = new MapData();
    this.mapScreen = new MapScreen(hudRoot, this.input, this.hud);
    this.worldMap = new WorldMapScreen(hudRoot, this.input, this.hud);
    this.minimap = new Minimap(this.hud.root);
    this.mapData.preload('forest', AREAS.forest.bounds);

    this._buildArea('village', AREAS.village.spawn);
    this._preloadAreas();
    this.hudRoot = hudRoot;
    if (/[?&]galerie=tiere/.test(location.search)) {
      // Tier-Galerie (src/debug/AnimalGallery.js) – alle Umgebungstiere mit der Spielfigur als Maßstab
      this.state = 'gallery';
      import('../debug/AnimalGallery.js').then((m) => { this.gallery = new m.AnimalGallery(this); });
    } else if (/[?&]galerie/.test(location.search)) {
      // Gegner-Galerie (src/debug/Gallery.js) – wird nur hier geladen
      this.state = 'gallery';
      import('../debug/Gallery.js').then((m) => { this.gallery = new m.Gallery(this); });
    } else {
      // Titelbildschirm immer zeigen; automatisierte Tests ohne Spielstand gehen direkt zur Charaktererstellung (außer mit ?titel)
      const skipTitle = navigator.webdriver && !SaveGame.has() && !/[?&]titel/.test(location.search);
      const go = () => (skipTitle ? this._startCreation(hudRoot) : this._showTitle());
      // Erster Start: Eingabeart wählen (Vorschlag passend zum Gerät). Automatisierte Tests überspringen das,
      // außer mit ?eingabe=frage
      const ask = !Settings.get('inputMode') && (!navigator.webdriver || /[?&]eingabe=frage/.test(location.search));
      if (ask) this._chooseInput(go);
      else go();
    }

    addEventListener('resize', () => {
      this._portraitOn = false;   // Porträt-Bildausschnitt beim nächsten Bild neu berechnen
      this.rig.resize();
      this.postfx.resize();
    });
  }

  _startCreation(hudRoot) {
    this.state = 'create';
    this.music.setTrack('title');
    this.hud.root.classList.add('hidden-hud');
    this.creation = new CharacterCreation(hudRoot, this.input, {
      onChange: (c) => this.player.setup(c.classId, c.colors, c.name),
      onDone: (c) => {
        this.player.setup(c.classId, c.colors, c.name);
        this.creation = null;
        this._portraitShot(false);
        // Neues Spiel: leere Truhe, frische Ware, Aufgaben zurücksetzen
        this.stash = new Array(SHOP.stashSize).fill(null);
        this.quest = { talkedToElder: false, bossDefeated: false, log: {} };
        this.enemies.defeated = 0;
        this.townPortalPos = null;
        this.waypoints = [...START_WAYPOINTS];
        this.areasUnlocked = new Set();
        this.areasSeen = new Set();
        this.lastWaypoint = 'dorf';
        this.lootState = { sinceLegendary: 0 };
        this.mapData.reset();
        this.mapData.revealAll('village');
        this.shopStock = makeShopStock(1, c.classId, SHOP.stockSize);
        this.postStock = [];
        this.mountStock = [];
        const hadSettlers = this.settlement.rescuedCount();
        this.settlement.reset();
        this.services.restock();
        this.board.restore();
        if (hadSettlers) this._buildArea('village', AREAS.village.spawn);
        this._placePlayer(AREAS.village.spawn);
        this._refreshLabels();
        this._startPlaying();
        this.effects.puff(this.player.position, [0xffe14d, 0xffffff, 0xff9ad0]);
        this.hud.showBanner(`Willkommen, ${this.player.name}! :sparkle:`, ':home: Dorf Sonnental – sprich zuerst mit Oma Linde :quest_new:', 3.5);
        this._save(false);
      },
    });
    this.hud.setDevice(this.input.device);
    this._updateCreationHint();
  }

  _updateCreationHint() {
    if (!this.creation) return;
    const h = this.hud;
    this.creation.setHint(`<span>${h.btn('nav')} Auswählen</span><span>${h.btn('confirm')} Bestätigen</span>
      <span>${h.btn('back')} Löschen</span>`);
  }

  start() {
    this.renderer.setAnimationLoop(() => this.tick());
  }

  tick() {
    // „Akku sparen“: höchstens 30 Bilder pro Sekunde (übrige Bildschirm-Takte auslassen)
    if (Settings.get('batterySaver')) {
      const now = performance.now();
      if (now - (this._lastFrame || 0) < 1000 / AUTO_GRAPHICS.battery - 4) return;
      this._lastFrame = now;
    }
    let dt = Math.min(this.clock.getDelta(), AUTO_GRAPHICS.maxDt); // große Sprünge (Tab-Wechsel) abfangen
    // Zeitlupe: Debug-Schalter (25 %) und kurze Momente im Spiel (z. B. Sprung-Stampfer am höchsten Punkt)
    if (this.debugSlow) dt *= DEBUG_SLOWMO;
    if (this._slow && this.state === 'play') {
      this._slow.t -= dt;
      dt *= this._slow.scale;
      if (this._slow.t <= 0) this._slow = null;
    }
    this.time += dt;
    this.input.update();
    if (this.input.padActive) this.audio.unlock(); // Ton auch per Controller freischalten
    if (this.state === 'create') this._tickCreation(dt);
    else if (this.state === 'title') this._tickTitle(dt);
    else if (this.state === 'travel') this._tickTravel(dt);
    else if (this.state === 'door') this._tickDoor(dt);
    else if (this.state === 'inventory') this.inventoryScreen.update(dt); // Spiel pausiert
    else if (this.state === 'skills') this.skillTreeScreen.update(dt);
    else if (this.state === 'shop') this.shopScreen.update(dt);
    else if (this.state === 'menu') this.menu.update(dt);
    else if (this.state === 'map') this.mapScreen.update(dt);
    else if (this.state === 'worldmap') this.worldMap.update(dt);
    else if (this.state === 'dialog') this.questDialog.update(dt);
    else if (this.state === 'gallery') this.gallery?.update(dt);
    else if (this.state === 'touchedit') { /* Layout-Editor: Spiel steht, Welt läuft weiter */ }
    else this._tickPlay(dt);
    // Touch: beim Wechsel in ein Menü alle gehaltenen Tasten loslassen
    if (this.state !== this._lastState) { if (this._lastState === 'play') this.touchUi.release(); this._lastState = this.state; }
    if (this.state === 'play' || this.state === 'touchedit') this.touchUi.update(this.player);
    // Ausrüstungs-Manager: Waffen in der Hand / weggesteckt, Treffer-Blinken (in allen Zuständen)
    this.player.gearManager?.update(dt, { player: this.player, playing: this.state === 'play',
      peaceful: this.world.areaId === 'village' || (!!this.interior && !this.interior.house) });
    this.quests.updateArrow(dt);
    this.world.update(dt, this.time, this.rig.camera);
    this.lightBudget.update(dt, this.player.position);
    this._updateAreaObjects(dt);
    this._updateDust(dt);
    this.effects.update(dt);
    this.postfx.updateWaves(this.hitStop > 0 ? 0 : dt);
    this.music.setDuck(['inventory', 'skills', 'shop', 'menu', 'map', 'dialog'].includes(this.state) && this.state !== 'title');
    this.music.update(dt);
    this._updateSeeThrough(dt);
    this._updateBlobShadows();
    (this.detailBudget ||= new DetailBudget(this.scene)).update(dt, this.player?.position);
    this.renderer.info.reset();
    this.postfx.render();
    this._watchPerformance(dt);
  }

  /** Vorschau: Kamera nah an der Figur, Figur dreht sich langsam */
  _tickCreation(dt) {
    this.creation.update(dt);
    const p = this.player, C = CREATION_PORTRAIT, V = this.creation.view, F = C.face;
    // Zoom weich nachführen (0 = ganze Figur, 1 = Gesicht)
    this._creationZoom = THREE.MathUtils.damp(this._creationZoom ?? 0, V.zoom, CREATION_VIEW.zoomSpeed, dt);
    const z = this._creationZoom, zs = z * z * (3 - 2 * z);
    // eigenes Drehen (Ziehen, rechter Stick) + leichtes automatisches Hin- und Herdrehen, das nach eigenem Drehen pausiert
    if (V.yaw !== this._creationYaw) { this._creationYaw = V.yaw; this._creationIdle = 0; }
    this._creationIdle = (this._creationIdle ?? CREATION_VIEW.idleTurnPause) + dt;
    const auto = Math.min(1, Math.max(0, this._creationIdle - CREATION_VIEW.idleTurnPause));
    this._creationAuto = THREE.MathUtils.damp(this._creationAuto ?? 1, auto, 2, dt);
    p.mesh.rotation.y = V.yaw + Math.sin(this.time * C.turn.speed) * C.turn.amount * (1 - zs * (1 - F.turn)) * this._creationAuto;
    p.parts.body.position.y = Math.abs(Math.sin(this.time * 2)) * 0.05 * (1 - zs);
    p.parts.anim?.play('idle'); p.parts.anim?.update(dt);   // Atmen, Blinzeln, Blick, Idle-Varianten
    this._portraitShot(true);
    const cam = this.rig.camera, P = p.position, mix = (a, b) => a + (b - a) * zs;
    cam.position.set(P.x + mix(C.camera.x, F.camera.x), P.y + mix(C.camera.y, F.camera.y), P.z + mix(C.camera.z, F.camera.z));
    const fov = mix(C.fov, F.fov);
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    this._camNear ??= cam.near;
    const near = mix(this._camNear, F.near);
    if (cam.near !== near) { cam.near = near; cam.updateProjectionMatrix(); }
    const look = this._portraitLook || (this._portraitLook = new THREE.Vector3());
    cam.lookAt(look.set(P.x + mix(C.look.x, F.look.x), P.y + mix(C.look.y, F.look.y), P.z + mix(C.look.z, F.look.z)));
    // Im Nahbild schaut die Figur in die Kamera und lächelt freundlich
    const face = p.parts.anim?.face;
    if (face) { face.lookAt(zs > 0.5 ? 0 : null, 0); if (zs > 0.5 && !this._creationSmile) face.express('smile', 0.5); else if (zs <= 0.5 && this._creationSmile) face.express(null); this._creationSmile = zs > 0.5; }
    this.postfx.setFocus(cam.position.distanceTo(look), C.blur.aperture, C.blur.maxblur);
    this.world.followTarget(P);
    this.hud.update(dt, p, 0);
  }

  /**
   * Porträt-Einstellung der Charaktererstellung an/aus: engeres Bildfeld, Figur rechts neben dem Menü
   * (verschobenes Bild statt gedrehter Kamera), zwei eigene Lichter, unscharfer Hintergrund.
   * Die beiden Lichter bleiben danach mit Stärke 0 in der Szene (gleiche Lichterzahl → kein Shader-Neubau).
   */
  _portraitShot(on) {
    const C = CREATION_PORTRAIT, cam = this.rig.camera;
    if (!this._portraitLights) {
      this._portraitLights = ['key', 'rim'].map((k) => {
        const L = new THREE.PointLight(C[k].color, 0, C[k].distance, 2);
        L.userData.portrait = k; this.scene.add(L);
        return L;
      });
      this.lightBudget.refresh();
    }
    this.villageLife?.setBuntingVisible(!on);
    if (on) {
      const P = this.player.position;
      for (const L of this._portraitLights) {
        const d = C[L.userData.portrait];
        L.position.set(P.x + d.x, P.y + d.y, P.z + d.z);
        L.intensity = d.intensity;
      }
      if (!this._portraitOn) {
        this._portraitOn = true;
        cam.fov = C.fov;
        const w = innerWidth, h = innerHeight;
        cam.setViewOffset(w, h, -(C.screenX - 0.5) * w, 0, w, h);   // Figur nach rechts schieben
        cam.updateProjectionMatrix();
        this.lightBudget.refresh();
      }
    } else if (this._portraitOn) {
      this._portraitOn = false;
      for (const L of this._portraitLights) L.intensity = 0;
      cam.fov = CAMERA.fov;
      if (this._camNear) cam.near = this._camNear;
      cam.clearViewOffset();
      cam.updateProjectionMatrix();
      this.postfx.setFocus(null);
      this.lightBudget.refresh();
    }
  }

  _tickPlay(dt) {
    const p = this.player;

    // Menüs öffnen (Spiel pausiert währenddessen). Mit Skillpunkten öffnet
    // Select direkt den Skilltree, sonst das Inventar. LB/RB wechselt den Reiter.
    if (!p.fainted && (this.input.pressed('inventory') || this.input.pressed('skilltree'))) {
      // bei Touch gibt es einen eigenen Fertigkeiten-Knopf: Rucksack öffnet dann immer das Inventar
      const tree = this.input.pressed('skilltree') || (p.skillPoints > 0 && this.input.mode !== 'touch');
      this._openMenu(tree ? 'skills' : 'inventory');
      return;
    }
    if (!p.fainted && this.input.pressed('pause')) { this._openPause(); return; }
    if (!p.fainted && this.input.pressed('townPortal')) this._openTownPortal();
    if (!p.fainted && this.input.pressed('map') && !this.interior) { this._openMap(); return; }
    if (!p.fainted && this.input.pressed('questlog')) { this._showQuestLog(false); return; }

    if (this._bossIntro(dt)) { this._updateBossFight(); return; }

    this._touchWalk(dt);
    // Auto-Zielerkennung: nächster Gegner in Reichweite der Klasse
    const target = this.enemies.nearest(p.position, p.stats.autoTargetRange);
    // Hit Stop: Figur, Gegner und Geschosse stehen kurz still (Funken, Staub und Kamera laufen weiter)
    const wdt = this.hitStop > 0 ? 0 : dt;
    this.hitStop = Math.max(0, this.hitStop - dt);
    p.update(wdt, this.input, target, this.world);
    this._heroLook(p, target);

    // Angriffe/Fähigkeiten wirken lassen
    this.enemies.hits = 0;
    for (const cast of p.pendingCasts) { this._skillSound(cast.def); executeSkill(this, cast.def); }
    p.pendingCasts.length = 0;
    this._handlePlayerEvents();
    this.attackFx.update(dt);
    this.classFx.update(dt);

    this.projectiles.update(wdt);
    this.spellFx.update(wdt);
    this.breakables.update(wdt);
    this.companions.update(wdt);
    this.skillObjects.update(wdt, this.time);
    this.enemies.update(wdt, p, this.rig.camera, (dmg, info = {}) => {
      const taken = p.takeDamage(dmg * Settings.difficulty.enemyDamage, info); // Schwierigkeit (Optionen)
      // Frostatem / Eisring: Kälte steigt (nur wo es Kälte gibt, src/systems/Cold.js), kurz langsamer
      if (info.cold && p.cold !== undefined && !p.fainted) p.cold = Math.min(100, p.cold + info.cold);
      if (info.slow && taken >= 0) p.applySlow(info.slow, info.cold ? 'frost' : 'web');
      // Dornenhaut (Druidin): wer trifft, bekommt Dornen ab
      if (p.buffs.thorns && info.from && !info.from.dead && taken >= 0) {
        const v = p.buffs.thorns.value;
        this.enemies.damage(info.from, { damage: [v, v], element: 'nature', effectChance: 0, feel: 'light' }, p, p.position, true);
        this.classFx.leaves(info.from.position, 4);
      }
      if (taken > 0) {
        this.audio.play('hurt');
        this.effects.number(p.position, `-${taken}`, 'hurt');
        this.hud.hurtFlash();
        this.input.rumble(0.8, 200);
        this.rig.shake(0.35);
      }
    });
    if (this.enemies.hits > 0) this._hitFeedback();

    if (this.enemies.landed) { this.enemies.landed = false; this.rig.shake(0.21); this.input.rumble(0.3, 120); }
    if (this.interior) { /* im Haus: keine Zonen, kein Fortschritt, kein Boss */ }
    else if (this.forest) this._updateForest();
    else if (this.world.areaId !== 'village') {
      loadedArea(this.world.areaId)?.update?.(this, dt);   // Gebiets-Modul (Zonen, Effekte)
      if (this.bossFight?.cfg) this._updateBossFight();     // Boss eines Gebiets-Moduls (z. B. Sandtyrann)
    }
    this.music.setCombat(this.world.areaId !== 'village' && this._enemiesNearby() ? 1 : 0);

    // Beute: aufsammeln, Truhen, Hinweis „RT Aufheben“
    this.loot.update(dt, this.time, this.rig.camera);
    this._updateInteraction(dt);
    if (this.world.areaId !== 'village') { this.rescue.update(dt, p); this.board.update(); this.encounters.update(dt, p); }

    this._updateWaypoints();
    this.quests.update(dt, p);
    this._updateMap(dt);
    this._updateFaint(dt);
    this.world.followTarget(p.position);
    this.world.updateFading(dt, p.position);
    // Sprungangriff: Kamera geht ein Stück mit nach oben, damit die Figur im Bild bleibt
    const jumpY = p.parts?.body?.position.y || 0;
    let camT = jumpY > 0.05 ? this._camT.copy(p.position).setY(p.position.y + jumpY * 0.7) : p.position;
    // Bosskampf: Kamera schaut ein Stück zur Königin, damit beide im Bild sind
    const boss = this.bossFight?.state === 'fighting' ? this.bossFight.boss : null;
    if (boss && !boss.dead) {
      this._camB ||= new THREE.Vector3();
      const y = camT.y;
      camT = this._camB.copy(camT).lerp(boss.position, boss.C?.camLook || 0.32).setY(y);
    }
    this.rig.update(dt, camT);
    this.hud.update(dt, p, this.enemies.defeated);
    this.hud.updateWorldLabels(this.rig.camera, p.position);
  }

  /** Kurze Zeitlupe (scale = Tempo, t = Dauer in Spielzeit) */
  slowMo(scale, t) { this._slow = { scale, t }; }

  /**
   * Treffer-Rückmeldung nach Schlagstärke (src/data/attacks.js → FEEL): Hit Stop, Kamerawackeln,
   * Vibration und geschichtetes Geräusch (Treffer + bei starken Schlägen ein tiefes „Umpf“).
   */
  _hitFeedback() {
    const E = this.enemies, id = E.hitFeel || 'skill', f = FEEL[id] || FEEL.skill;
    const many = Math.min(3, E.hits);
    if (f.hitStop) this.hitStop = Math.min(HIT_STOP_MAX, Math.max(this.hitStop, f.hitStop + (many - 1) * 0.01));
    this.rig.shake(f.shake * (1 + (many - 1) * 0.15));
    this.input.rumble(Math.min(1, f.rumble[0] + (E.hitCrit ? 0.15 : 0)), f.rumble[1]);
    this.audio.play(id === 'ranged' ? 'hitSoft' : f.umpf ? 'hitHeavy' : 'hit');
    if (f.umpf) this.audio.play('umpf');
    if (E.hitCrit) this.audio.play('critDing');
    // Schichten: Material des Gegners (Holz, Panzer, Fell …), Klinge auf Panzer klirrt, Element zischt/knistert/klirrt
    const HL = HIT_LAYERS, melee = id !== 'ranged';
    if (E.hitMat && HL.material[E.hitMat]) this.audio.play(HL.material[E.hitMat], HL.vol.material * (melee ? 1 : 0.6));
    if (melee && (E.hitMat === 'shell' || E.hitMat === 'chitin') && !['staff', 'nature', 'bow'].includes(this.player.loadout?.family)) this.audio.play(HL.metal, HL.vol.metal);
    if (E.hitEl && HL.element[E.hitEl]) this.audio.play(HL.element[E.hitEl], HL.vol.element);
    E.hitFeel = null; E.hitCrit = false; E.hitMat = null; E.hitEl = null;
    // Betäubungsleiste voll (src/data/combat.js → STUN_BAR): beim Boss ein großer Moment mit Zeitlupe
    if (E.stunBreak) {
      if (E.stunBreak === 'boss') { this.slowMo(0.3, 0.45); this.rig.shake(0.6); this.input.rumble(1, 380); }
      else this.rig.shake(0.25);
      E.stunBreak = null;
    }
  }

  _openMenu(which) {
    this.inventoryScreen.isOpen && (this.inventoryScreen.el.style.display = 'none', this.inventoryScreen.isOpen = false);
    this.skillTreeScreen.isOpen && (this.skillTreeScreen.el.style.display = 'none', this.skillTreeScreen.isOpen = false);
    this.state = which;
    this.hud.root.classList.add('hidden-hud');
    this.hud.setPrompt(null);
    if (which === 'inventory') this.inventoryScreen.open(this.player);
    else this.skillTreeScreen.open(this.player);
    this.audio.play('click');
  }

  /** Gegner besiegt: Beute, Erfahrung, vielleicht Level-Up */
  _enemyDefeated(e) {
    this.audio.play('poof');
    if (e.isBoss) { this._bossDefeated(e); return; }
    this.quests.onKill(e);
    this.board.onKill(e);
    // Helfer des Bosses: nur Gold/Tränke, ein Viertel der Erfahrung (sonst lohnt es sich, den Kampf zu strecken)
    this.loot.enemyDrop(e.position, e.level, e.tierId, { noItems: !!e.minion });
    const p = this.player;
    const xp = Math.round(enemyXp(e.tierId, e.level, p.level) * (e.minion ? ENEMY_XP.minionFactor : 1));
    if (e.tierId === 'elite') {
      this.hud.toast(`:crown: ${e.name} besiegt!`);
      this.input.rumble(0.7, 300);
      this.rig.shake(0.28);
    }
    this.effects.number(e.position, `+${xp} XP`, 'xp');
    Stats.kill(e.tierId, e.level); Stats.xp(e.minion ? 'boss-helfer' : 'gegner', `${e.tierId} L${e.level}`, xp);
    const ups = p.gainXp(xp);
    if (ups > 0) this._levelUp();
  }

  /** Level-Up: zählen, Anzeige, Gebiete prüfen. show = false: nur das Unsichtbare (Banner/Effekt kommen später) */
  _levelUp(show = true) {
    const p = this.player;
    if (show !== 'only') {
      Stats.levelUp(p.level);
      this.hud.setPlayer(p);
      setTimeout(() => this._checkAreaUnlocks(), 3400);
    }
    if (!show) return;
    this.effects.levelUp(p.position);
    this.audio.play('levelUp');
    this.input.rumble(0.6, 400);
    this.hud.showBanner(`:xp: Level ${p.level}! :xp:`,
      `+1 Skillpunkt – drücke ${this.hud.btn('inventory')} für den Skilltree`, 3.2);
  }

  _updateInteraction(dt = 0) {
    const f = this.loot.focus, h = this.hud, p = this.player;
    // Bewohner, Portale, Lagertruhe haben Vorrang vor Beute
    let near = null, nearD = Infinity;
    for (const it of this.interactables) {
      const d = Math.hypot(it.pos.x - p.position.x, it.pos.z - p.position.z);
      if (d < it.range && d < nearD) { near = it; nearD = d; }
    }
    if (this._holdIt && this._holdIt !== near) { this._holdIt.holdT = 0; this._holdIt = null; this.rescue.setHold(0); }
    if (near?.hold && !p.fainted) {
      // Gedrückt halten (z. B. Gefangene befreien): Fortschrittskreis
      h.setPrompt(`${h.btn('interact')} halten: ${near.label}`);
      if (this.input.held('interact')) {
        near.holdT = (near.holdT || 0) + dt;
        this._holdIt = near;
        if (Math.random() < dt * 6) this.audio.play('click');
        this.rescue.setHold(Math.min(1, near.holdT / near.hold.time));
        if (near.holdT >= near.hold.time) { near.holdT = 0; this._holdIt = null; this.rescue.setHold(0); h.setPrompt(null); near.hold.done(); }
      } else if (near.holdT) { near.holdT = Math.max(0, near.holdT - dt * 2); this.rescue.setHold(near.holdT / near.hold.time); }
      return;
    }
    if (near && !p.fainted) {
      h.setPrompt(`${h.btn('interact')} ${near.label}`);
      if (this.input.pressed('interact')) { this.audio.play('click'); near.action(); }
      return;
    }
    if (!f || p.fainted) { h.setPrompt(null); return; }
    if (f.type === 'chest') h.setPrompt(f.chest.ice ? `:ice_block: Eingefroren: ${f.chest.def.name} (Eis zerschlagen – Feuer taut schneller)` : `${h.btn('interact')} Öffnen: ${f.chest.def.name}`);
    else {
      const it = f.drop.item;
      h.setPrompt(`${h.btn('interact')} Aufheben: <span style="color:${RARITIES[it.rarity].color}">${it.name}</span>`);
    }
    if (this.input.pressed('interact')) {
      const res = this.loot.interact();
      if (res?.msg) h.toast(res.msg);
      if (res?.msg && !res.full) this.audio.play('chest');
      if (res?.item) {
        this.audio.play('pickup');
        this.effects.number(this.player.position, `+ ${res.item.name}`, 'info');
        if (res.item.rarity === 'legendary') { h.toast('Legendär! :skillpoint:'); this.input.rumble(0.6, 300); }
      }
    }
  }

  /**
   * Touch: Beute direkt antippen. Liegt sie nah genug, wird sie sofort aufgehoben, sonst läuft die Figur hin
   * (bis der Stick wieder benutzt wird).
   */
  touchTapWorld(x, y) {
    if (this.state !== 'play') return;
    const cam = this.rig.camera, v = new THREE.Vector3();
    let best = null, bd = TOUCH.lootTapRadius;
    for (const d of this.loot.drops) {
      if (d.kind !== 'item' || !d.landed) continue;
      v.set(d.pos.x, 0.4, d.pos.z).project(cam);
      const dist = Math.hypot((v.x + 1) / 2 * innerWidth - x, (1 - v.y) / 2 * innerHeight - y);
      if (dist < bd) { bd = dist; best = d; }
    }
    if (best) this._tapWalk = { drop: best, t: 8 };
  }

  _touchWalk(dt) {
    const w = this._tapWalk, p = this.player;
    if (!w) return;
    w.t -= dt;
    if (w.t <= 0 || !this.loot.drops.includes(w.drop) || Math.hypot(this.input.move.x, this.input.move.y) > 0.05) { this._tapWalk = null; return; }
    const dx = w.drop.pos.x - p.position.x, dz = w.drop.pos.z - p.position.z, d = Math.hypot(dx, dz);
    if (d < 1.1) {
      this._tapWalk = null;
      this.loot.focus = { type: 'item', drop: w.drop };
      this.input.touch.tap('interact');   // wie die Kontext-Taste: aufheben im nächsten Frame
      return;
    }
    // Kamera schaut von Süden: Welt -Z = Bildschirm oben
    this.input.move.x = dx / d; this.input.move.y = -dz / d;
  }

  /** Ausrüstung geändert: Werte neu berechnen, Modell & HUD aktualisieren */
  _equipmentChanged() {
    const p = this.player;
    const before = p.equipSeen || {};
    let fresh = null;
    for (const [slot, it] of Object.entries(p.inventory.equipment)) if (it && before[slot] !== it) fresh = it;
    p.recalcStats();
    p.refreshModel();
    this.hud.setPlayer(p);
    if (fresh) {   // neu angelegt: Klang je Material, kurzes Aufglitzern
      this.audio.play(equipSound(fresh));
      this.effects.sparkleUp(p.position, fresh.rarity === 'legendary' ? 0xe0925a : 0xfff0c0);
    }
  }

  _handlePlayerEvents() {
    const p = this.player;
    for (const ev of p.events) {
      this.attackFx.onEvent(ev);
      if (ev.type === 'drink') {
        const heal = ev.kind === 'health';
        this.effects.sparkleUp(p.position, heal ? 0x7dff8a : 0x6fb8ff);
        this.audio.play('drink');
        this.effects.number(p.position, `+${ev.amount}`, heal ? 'heal' : 'mana');
      } else if (ev.type === 'noMana') this.hud.toast('Nicht genug Mana! :mana:');
      else if (ev.type === 'noPotion') this.hud.toast(ev.kind === 'health' ? 'Keine Lebenstränke mehr!' : 'Keine Manatränke mehr!');
      else if (ev.type === 'dodge') this._dodgeFx(ev);
      else if (ev.type === 'block') {   // Schild hat geblockt: Klonk, Funken, „Geblockt!“
        const f = p.facing, at = p.position.clone().add(new THREE.Vector3(Math.sin(f - 0.6) * 0.5, 0, Math.cos(f - 0.6) * 0.5));
        this.audio.play('block');
        this.effects.blockSpark(at);
        this.effects.number(p.position, ':sk_shield: Geblockt!', 'block');
        this.input.rumble(0.4, 80);
      } else if (ev.type === 'needsWeapon') {
        this.audio.play('nope');
        this.hud.toast(`${ev.name} – benötigt ${needsText(ev.needs)}`);
      }
      else if (ev.type === 'sticky') this.effects.number(p.position, ev.kind === 'frost' ? ':st_frozen: Steifgefroren!' : ':web: Klebrig!', 'info');
      else if (ev.type === 'held') this.effects.number(p.position, ':scorpion: Gepackt!', 'info');
      else if (ev.type === 'full') this.hud.toast(ev.kind === 'health' ? 'Leben ist schon voll :heart:' : 'Mana ist schon voll :mana:');
    }
    p.events.length = 0;
  }

  /**
   * Bei 0 Leben: umkippen, Sterne kreisen über dem Kopf, das Bild wird langsam dunkel.
   * Aufwachen am zuletzt besuchten Wegstein mit vollem Leben/Mana; 10 % Gold sind weg
   * (Schwierigkeit), die Gegner sind wieder da. Im Bosskampf: vor der Arena aufwachen,
   * die Königin hat sich wieder ganz erholt.
   */
  _updateFaint(dt) {
    const p = this.player;
    if (!p.fainted) { this.faintTimer = 0; return; }
    if (this.faintTimer === 0) {
      this.input.rumble(1, 400); this.companions.clear(); this.skillObjects.clear();
      this.audio.play('faint');
      this._faintStars = this._makeFaintStars();
      this.scene.add(this._faintStars);
      this._faintInBoss = this.bossFight?.state === 'fighting' ? (this.bossFight.cfg || BOSS) : null;
    }
    this.faintTimer += dt;
    p.mesh.rotation.z = Math.min(Math.PI / 2, this.faintTimer * 4); // umkippen
    if (this._faintStars) {   // über dem Kopf der liegenden Figur
      const k = Math.min(1, this.faintTimer * 4);
      const off = new THREE.Vector3(-1.45 * k, 0, 0).applyAxisAngle(THREE.Object3D.DEFAULT_UP, p.mesh.rotation.y);
      this._faintStars.position.copy(p.position).add(off);
      this._faintStars.position.y = 0.75 + (1 - k) * 1.2 + Math.sin(this.faintTimer * 4) * 0.05;
      this._faintStars.rotation.y += dt * 3;
    }
    // langsam abdunkeln (ab der Hälfte)
    const half = FAINT.duration * 0.45;
    if (this.faintTimer > half) this.hud.setFade(Math.min(1, (this.faintTimer - half) / (FAINT.duration - half)));
    if (this.faintTimer >= FAINT.duration) {
      const boss = this._faintInBoss;
      this.scene.remove(this._faintStars); this._faintStars = null;
      p.wakeUp();
      const lost = Math.floor(p.inventory.gold * Settings.difficulty.goldLoss);
      p.inventory.gold -= lost;
      this.townPortalPos = null;
      // Ziel: im Bosskampf der Wegstein vor der Arena, sonst der zuletzt besuchte
      const bossWp = boss ? (boss === BOSS ? 'arena' : this.bossFight?.faintWp || 'dorf') : null;
      const wpId = boss ? bossWp : (this.waypoints.includes(this.lastWaypoint) ? this.lastWaypoint : 'dorf');
      if (boss && !this.waypoints.includes(bossWp)) this.waypoints.push(bossWp);
      const w = waypointById(wpId);
      this.lastWaypoint = w.id;
      this.travel(w.area, arrivalAt(w), () => {
        this.effects.sparkleUp(p.position, 0xfff3b0);
        const goldTxt = lost > 0 ? ` Leider sind ${lost} :coin: aus der Tasche gefallen.` : '';
        this.hud.showBanner(':sun: Ausgeschlafen!', `${w.icon} ${w.name}`, 2.4);
        const rec = boss && boss !== BOSS ? boss.text.recovered : 'Kribbelbein hat sich erholt – versuch’s nochmal!';
        this.hud.toast(boss ? `${rec}${goldTxt}` : `Wieder ganz fit!${goldTxt}`);
      });
      this.travelInfo.t = 0.4;   // schon dunkel: gleich umbauen, dann aufblenden
      this.travelInfo.slow = true;
    }
  }

  /** Kleiner Sternenkranz über dem Kopf (während der Ohnmacht) */
  _makeFaintStars() {
    const g = new THREE.Group();
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.08 : 0.19, a = (i / 10) * Math.PI * 2;
      if (i) shape.lineTo(Math.cos(a) * r, Math.sin(a) * r); else shape.moveTo(r, 0);
    }
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false });
    const mat = new THREE.MeshBasicMaterial({ color: 0xffe27a });
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(geo, mat);
      const a = (i / 4) * Math.PI * 2;
      m.position.set(Math.cos(a) * 0.38, 0, Math.sin(a) * 0.38);
      m.rotation.y = -a;
      g.add(m);
    }
    for (const m of g.children) m.rotation.x = 0;
    return g;
  }

  // =====================================================================
  //  Gebiete & Reisen (Phase 6)
  // =====================================================================

  /** Zustand für die Freischalt-Bedingungen der Weltkarte */
  _areaCtx() {
    return { level: this.player.level, unlocked: this.areasUnlocked,
      bossDefeated: (id) => { const k = gebietById(id)?.boss?.key; return !!(k && this.quest[k]); },
      questDone: (id) => this.quests?.st(id) === 'done' };
  }

  /** Gebietsstufe für die Händler im Dorf: das höchste freigeschaltete Gebiet (AREA_LEVELS in areas.js) */
  _shopArea() {
    let best = AREA_LEVELS.forest;
    for (const g of GEBIETE) if (this.areaOpen(g.id) && AREA_LEVELS[g.id].boss > best.boss) best = AREA_LEVELS[g.id];
    return best;
  }

  /** Neue Ware beim Schmied (nach jeder Rückkehr ins Dorf) */
  _restockShop() {
    this.shopStock = makeShopStock(this.player.level, this.player.classId, SHOP.stockSize, this._shopArea());
    this.postStock = [];   // die Händlerin am Handelsposten packt beim nächsten Besuch neu aus
    this.mountStock = [];  // Gunnar am Bergposten auch
  }

  /** Ware der Händlerin Samira (Handelsposten Glutsand): Gebietsstufe Glutsand, bessere Seltenheit */
  _postWares() {
    if (!this.postStock.length) {
      this.postStock = makeShopStock(this.player.level, this.player.classId, SHOP.stockSize, AREA_LEVELS.glutsand, 'tradingPost', 'wueste');
    }
    return this.postStock;
  }

  /** Ware von Händler Gunnar (Bergposten Frostzinnen): Gebietsstufe Frostzinnen, Rüstung immer als Pelzware mit Wärme */
  _mountWares() {
    if (!this.mountStock.length) {
      this.mountStock = makeShopStock(this.player.level, this.player.classId, SHOP.stockSize, AREA_LEVELS.frostzinnen, 'mountainPost', 'frost')
        .map((it) => furify(it));
    }
    return this.mountStock;
  }

  /** Bereisbar? (status 'offen', oder 'gesperrt' mit erfüllter Bedingung) */
  areaOpen(id) { return id === 'village' || gebietOffen(gebietById(id), this._areaCtx()); }

  /** Neue Gebiete freischalten, sobald ihre Bedingung erfüllt ist (Level, Boss, Auftrag) */
  _checkAreaUnlocks(quiet = false) {
    for (const g of GEBIETE) {
      if (g.status !== 'gesperrt' || this.areasUnlocked.has(g.id) || !this.areaOpen(g.id)) continue;
      this.areasUnlocked.add(g.id);
      loadArea(g.id).catch(() => {});
      if (!quiet) {
        this.hud.showBanner(':map: Ein neuer Weg hat sich geöffnet!', `${g.symbol} ${g.name} – reise über die Weltkarte am Dorfplatz dorthin`, 4.5);
        this.audio.play('unlock');
        this.input.rumble(0.4, 300);
      }
    }
  }

  /** Szenen-Module der offenen Gebiete im Hintergrund laden (ihre Wegsteine erscheinen dann auf der Karte) */
  _preloadAreas() {
    for (const g of GEBIETE) if (this.areaOpen(g.id)) loadArea(g.id).catch(() => {});
  }

  /**
   * Mit Überblendung in ein Gebiet reisen. `then` läuft nach der Ankunft.
   * Das Szenen-Modul des Ziels wird bei Bedarf nachgeladen (src/areas/<gebiet>/); beim Wechsel
   * in ein anderes Gebiet zeigt ein Ladebild auf Pergament Gebietsname und einen kleinen Tipp.
   */
  travel(areaId, arrive, then) {
    this.state = 'travel';
    const tr = this.travelInfo = { areaId, arrive, then, t: 0, built: false,
      card: areaId !== this.world.areaId, ready: areaId === 'village' || !!loadedArea(areaId) };
    if (!tr.ready) {
      loadArea(areaId).then(() => { tr.ready = true; }).catch((err) => {
        console.error(err);
        tr.areaId = 'village'; tr.arrive = AREAS.village.arrive; tr.ready = true; tr.failed = true;
      });
    }
    this.hud.setPrompt(null);
    this.audio.play('portal');
  }

  _tickTravel(dt) {
    const tr = this.travelInfo;
    tr.t += dt;
    const half = 0.4;
    if (!tr.built) {
      this.hud.setFade(Math.min(1, tr.t / half));
      // Ladebild: kurz stehen lassen, damit man Name und Tipp lesen kann
      if (tr.card && !tr.slow && tr.t >= half * 0.7 && !tr.cardShown) {
        tr.cardShown = true;
        const g = gebietById(tr.areaId);
        this.hud.showTravelCard({ name: tr.areaId === 'village' ? AREAS.village.name : AREAS[tr.areaId]?.name || g?.name,
          icon: tr.areaId === 'village' ? ':home:' : g?.symbol || ':map:', tip: this._travelTip(), level: g?.empfohlenesLevel });
      }
      const hold = tr.cardShown ? 1.7 : 0;
      if (tr.t >= half + hold && tr.ready) {
        tr.built = true; tr.tb = tr.t;
        const from = this.world.areaId;
        // 'start' = erster Wegstein des Gebiets (Reisen über die Weltkarte)
        const first = tr.arrive === 'start' && firstWaypointOf(tr.areaId);
        if (first) this.lastWaypoint = first.id;
        // Zurück im Dorf: jede gerettete Person kommt eine Baustufe weiter (vor dem Aufbau!)
        if (tr.areaId === 'village' && from !== 'village') this.settlement.advanceOnReturn();
        this._buildArea(tr.areaId, first ? arrivalAt(first) : tr.arrive === 'start' ? AREAS[tr.areaId].arrive : tr.arrive);
        this._arrived(from, tr.areaId);
        this.hud.hideTravelCard();
        if (tr.failed) this.hud.toast('Dieses Gebiet konnte nicht geladen werden – zurück ins Dorf :home:');
      }
    } else {
      const back = tr.slow ? 1.4 : half;   // nach Ohnmacht langsam aufblenden
      const k = tr.t - tr.tb;
      this.hud.setFade(Math.max(0, 1 - k / back));
      if (k >= back + 0.05) {
        this.hud.setFade(0);
        this.state = 'play';
        tr.then?.();
      }
    }
    this.rig.update(dt, this.player.position);
  }

  /** Zufälliger Tipp für das Ladebild */
  _travelTip() {
    const b = (a) => this.hud.btn(a);
    const tips = [
      `${b('dodge')} Ausweichen: ein schneller Schritt aus der Gefahr – du hast 2 Ladungen.`,
      'Rote Flächen am Boden zeigen, wo gleich ein Angriff landet. Schnell raus da!',
      'Wegsteine leuchten auf, wenn du vorbeiläufst. Dann kannst du jederzeit dorthin reisen.',
      'Mit einem Schild blockst du manche Angriffe ganz von allein.',
      `${b('townPortal')} öffnet ein Portal zurück ins Dorf – praktisch, wenn die Tränke ausgehen.`,
      'Oma Linde kann deinen Fertigkeitsbaum zurücksetzen, wenn du etwas Neues ausprobieren willst.',
      'Vertraute Waffen machen 20 % mehr Schaden. Welche vertraut sind, zeigt der Fertigkeitsbaum.',
      'Auf der Weltkarte warten noch viele Gebiete unter dem Nebel …',
    ];
    return tips[Math.floor(Math.random() * tips.length)];
  }

  /** Nach der Ankunft: Im Dorf neue Ware & automatisch speichern */
  _arrived(from, to) {
    const A = AREAS[to], g = gebietById(to);
    this.hud.showBanner(to === 'village' ? `:home: ${A.name}` : `${g?.symbol || ':tree_fir:'} ${A.name}`,
      to === 'village' ? 'Hier bist du sicher.' : 'Pass gut auf dich auf!', 2.2);
    if (to === 'village') {
      if (from !== 'village') { this._restockShop(); this.services.restock(); this.board.refresh(); }
      this.settlement.celebrate();
      this._save(true);
    }
  }

  /** Gebiet neu aufbauen (altes komplett entfernen) */
  /**
   * Durchsicht (src/systems/SeeThrough.js): neue Materialien alle 2 s ergänzen, Lage der Figur jedes Bild.
   * Im Titelbild (Figur unsichtbar) aus, sonst weich an.
   */
  _updateSeeThrough(dt) {
    this._seeApplyT = (this._seeApplyT ?? 0) - dt;
    const key = `${this.world.areaId}|${this.interior ? 1 : 0}|${this.scene.children.length}`;
    if (this._seeApplyT <= 0 || key !== this._seeKey) { this._seeApplyT = 2; this._seeKey = key; SeeThrough.apply(this.scene); }
    const want = this.state !== 'title' && this.state !== 'gallery' && this.player.mesh.visible ? 1 : 0;
    this._seeK = THREE.MathUtils.damp(this._seeK ?? want, want, 6, dt);
    this.seeThrough = SeeThrough;   // für Tests (?debug): __game.seeThrough.enabled = false
    SeeThrough.update(this.rig.camera, this.renderer, this.player.position, this._seeK);
  }

  _buildArea(areaId, arrive) {
    this.companions.clear(); this.skillObjects.clear(); this.projectiles.clear(); this.classFx.clear(); this.spellFx.clear(); this.breakables.clear();
    if (this.interior) this._closeInterior();   // zuerst: holt im Gebiets-Haus Gegner/Beute von draußen zurück …
    this.loot.clear(); this.enemies.clear(); this.quests.clearPickups(); this.rescue?.clear();   // … die hier mit weg sollen
    this.villageLife?.dispose(); this.villageLife = null;
    this.world.dispose();
    this.world = new World(this.scene, areaId);
    this.player?.setArea?.(areaId);
    this.enemies.world = this.world;
    this.portals = []; this.interactables = []; this.village = null; this.forest = null;
    this.areaNpcs = [];
    this.hud.setProgress(null);
    this.hud.setBoss(null);
    this.bossFight = null;
    this.rig.zoomTarget = 1;
    const A = AREAS[areaId], root = this.world.root;
    if (this.state !== 'title') this.music.setTrack(A.music || areaId); // 'village' | 'forest'
    this.music.setBirds(A.music || areaId);
    this.music.setCombat(0);

    if (areaId === 'village') {
      this.village = buildVillage(this.world);
      this.settlement.build(this.world, this.village);
      // Auftragstafel am Dorfplatz
      this.interactables.push({ pos: new THREE.Vector3(JOB_BOARD.x + Math.sin(JOB_BOARD.rot) * 1.3, 0, JOB_BOARD.z + Math.cos(JOB_BOARD.rot) * 1.3),
        range: 2.2, label: 'Auftragstafel lesen :board:', board: true, action: () => this.board.open() });
      this.villageLife = new VillageLife(this, this.world, this.village);
      // Bewohner: mit RT/F ansprechen
      for (const n of this.village.npcs) {
        this.interactables.push({ pos: n.position, range: 2.6, label: `Sprechen: ${n.name}`,
          action: () => this._talkTo(n.id), npc: n });
      }
      // Haustüren: mit RT/F (Controller: A-Taste des Hinweises) betreten
      this.stashChest = null;
      for (const b of this.village.buildings) {
        const spot = b.marks.door_spot?.[0];
        if (!spot) continue;
        const pos = spot.getWorldPosition(new THREE.Vector3());
        this.interactables.push({ pos, range: 1.7, label: `Betreten: ${b.def.name}`, door: b,
          action: () => this._enterHouse(b) });
      }
      // Reisestation mit der Weltkarte (Dorfplatz)
      const ts = VILLAGE.travelStation;
      this.travelStation = buildTravelStation(root, ts.x, ts.z, worldAreas((id) => this.areaOpen(id)), ts.rot);
      this.world.obstacles.push({ x: ts.x, z: ts.z, r: 1.3 });
      this.interactables.push({ pos: new THREE.Vector3(ts.x - 0.9, 0, ts.z + 1.1), range: 2.4, label: 'Weltkarte: Reisen :map:',
        action: () => this._openWorldMap(true) });
      // Portal in den Funkelwald (Anfang)
      this._addPortal(A.portal, 0x8a6bff, ':tree_fir: Funkelwald', 'Reisen: Funkelwald',
        () => this.travel('forest', AREAS.forest.arrive));
      // Dein eigenes Portal zurück zu der Stelle, an der du es geöffnet hast
      if (this.townPortalPos) {
        const tp = this.townPortalPos;
        this._addPortal(VILLAGE.townPortal, 0x6fe0ff, ':sparkle: Dein Portal', 'Reisen: zurück zu deinem Portal',
          () => this.travel('forest', { x: tp.x, z: tp.z + 1.6 }));
      }
    } else {
      // Jedes andere Gebiet baut sein eigenes Szenen-Modul (src/areas/<gebiet>/, vorher geladen)
      loadedArea(areaId).build(this, this.world);
    }
    // Begehbare Häuser im Gebiet (src/data/areaHouses.js): Tür mit RT/F (A) – drinnen Gegner und eine Truhe
    this.areaHouses = areaId === 'village' ? [] : placeAreaHouses(this.world, areaId);
    for (const b of this.areaHouses) {
      const spot = b.marks.door_spot?.[0];
      if (!spot) continue;
      const pos = spot.getWorldPosition(new THREE.Vector3());
      this.interactables.push({ pos, range: HOUSE_RULES.enterRange, label: `Betreten: ${b.def.name}`, door: b,
        action: () => this._enterHouse(b) });
    }
    this.rescue.build(this.world, areaId);   // Gefangene + Wachen (nur Gebiete mit Leuten zum Retten)
    this.board.spawn(this.world, areaId);    // angenommene Kopfgelder
    this.encounters.build(this.world, areaId);
    // Wegsteine: vorbeilaufen aktiviert, RT/F (A) öffnet die Karte zum Reisen
    this.waypointStones = [];
    for (const def of WAYPOINT_LIST.filter((w) => w.area === areaId && !w.hidden)) {
      const w = buildWaypointStone(this.world, def);
      setWaypointLit(w, this.waypoints.includes(w.id), true);
      this.waypointStones.push(w);
      this.interactables.push({ pos: w.pos, range: 2.4, label: `Wegstein: ${w.name}`, action: () => this._openMap(w.id), wp: w });
    }
    this.breakables.build(this.world, areaId);   // nach Truhen, Wegsteinen und Portalen (die bleiben frei)
    this.zone = null;
    this._placePlayer(arrive);
    this.quests.spawnPickups();
    // Alles, was nach der Welt gebaut wurde (Dorfrand, Häuser …), ins Ausdünnen pro Stück aufnehmen
    this.world._collectCullables(); this.world.applyQuality();
    // Karte: Gebiet einmal von oben abfotografieren (passiert hinter der Überblendung) – mit allen Stücken
    this.world.culler?.showAll();
    this.mapData.capture(areaId, this.world, this.renderer, this.scene);
    this.world.culler?.force();
    if (areaId === 'village') this.mapData.revealAll('village');
    this.hud.setArea(A.name);
    this.postfx.setMood({ heat: A.heatHaze || 0 });   // Hitzeflimmern (nur Wüste)
    this._refreshLabels();
  }

  _addPortal(pos, color, name, label, action, range = 2.4) {
    const portal = new Portal(this.world.root, pos.x, pos.z, color, name);
    this.world.obstacles.push({ x: pos.x - 1.6, z: pos.z, r: 0.4 }, { x: pos.x + 1.6, z: pos.z, r: 0.4 });
    this.portals.push(portal);
    const it = { pos: new THREE.Vector3(pos.x, 0, pos.z + 0.8), range, label, action, portal };
    this.interactables.push(it);
    return it;
  }

  _addTownPortalInForest() {
    const tp = this.townPortalPos;
    this.townPortalIt = this._addPortal(tp, 0x6fe0ff, ':sparkle: Dein Portal', 'Reisen: Dorf Sonnental',
      () => this.travel('village', AREAS.village.arrive));
  }

  /** Steuerkreuz unten / T: Portal ins Dorf öffnen (nur im Wald) */
  _openTownPortal() {
    if (this.world.areaId === 'village') { this.hud.toast('Du bist schon im Dorf :home:'); return; }
    const p = this.player;
    // Altes Portal entfernen
    if (this.townPortalIt) {
      const old = this.townPortalIt;
      this.world.root.remove(old.portal.mesh);
      this.portals.splice(this.portals.indexOf(old.portal), 1);
      this.interactables.splice(this.interactables.indexOf(old), 1);
    }
    // Hinter der Figur (Richtung Bildschirm oben), damit es sie nicht verdeckt
    const at = new THREE.Vector3(p.position.x, 0, p.position.z - 2.6);
    this.world.resolveCollision(at, 1.4);
    this.townPortalPos = { x: at.x, z: at.z };
    this._addTownPortalInForest();
    this.effects.puff(new THREE.Vector3(this.townPortalPos.x, 0.5, this.townPortalPos.z), [0x6fe0ff, 0xffffff, 0xb08aff]);
    this.audio.play('unlock');
    this.input.rumble(0.3, 150);
    this.hud.toast('Portal ins Dorf geöffnet :sparkle:');
    this._refreshLabels();
  }

  _placePlayer(at) {
    const p = this.player;
    p.position.set(at.x, 0, at.z);
    p.spawn.set(AREAS.village.spawn.x, 0, AREAS.village.spawn.z);
    if (p.mesh) p.mesh.position.copy(p.position);
    this.rig.snapTo(p.position);
    this.world.followTarget(p.position);
  }

  /** Namensschilder über Bewohnern, Portalen & Truhe */
  _refreshLabels() {
    const list = [];
    for (const it of this.interactables) {
      if (it.npc) {
        const mark = this._npcMark(it.npc.talk || it.npc.id);
        list.push({ pos: it.npc.position, height: it.npc.id === 'paul' ? 2.2 : 2.9, html: `${mark}${it.npc.icon} ${it.npc.name}` });
      } else if (it.portal) list.push({ pos: it.portal.position, height: 3.6, html: it.portal.label });
      else if (it.wp) list.push({ pos: it.wp.pos, height: 3.6, html: it.wp.active ? `:waypoint: ${it.wp.icon} ${it.wp.name}` : ':waypoint: Wegstein' });
      else if (it.gate) list.push({ pos: it.pos, height: 5.6, html: ':spider: Kribbelbeins Reich' });
      else if (it.board) list.push({ pos: it.pos, height: 3.0, html: `${this._npcMark('board')}:board: Auftragstafel` });
    }
    for (const it of this.interactables) {
      if (it.door) {
        const sign = DOOR_SIGNS[it.door.def.id];
        if (!sign) continue;
        const giver = Object.keys(QUEST_GIVERS).find((g) => QUEST_GIVERS[g].house === it.door.def.id);
        const mark = giver ? this._npcMark(giver) : '';
        list.push({ pos: it.pos, height: 3.2, html: mark + sign });
      } else if (it.exit) list.push({ pos: it.pos, height: 1.4, html: ':door: Ausgang' });
    }
    if (this.stashChest) list.push({ pos: this.stashChest.position, height: 1.6, html: ':chest: Lagertruhe' });
    this.hud.setWorldLabels(list);
    this._updateQuestHud();
  }

  /** Symbol über Auftraggebern: :quest_new: (Oma Linde am Anfang), :quest: neuer Auftrag, :quest_done: abgeben */
  _npcMark(id) {
    if (id === 'elder' && !this.quest.talkedToElder) return '<span class="mark">:quest_new:</span>';
    if (this.rescue.isCaged(id)) return '<span class="mark">:quest_new:</span>';
    if (this.encounters.isWaiting(id)) return '<span class="mark ready">:quest_done:</span>';
    const m = this.quests.markFor(id);
    return m ? `<span class="mark ${m === ':quest_done:' ? 'ready' : 'new'}">${m}</span>` : '';
  }

  _updateQuestHud() {
    const q = this.quest;
    if (!q.talkedToElder) { this.hud.setQuest(':quest: <b>Aufgabe:</b> Besuche Oma Linde im Haus mit dem Uhrturm :time:'); return; }
    const list = this.quests.tracked(3);
    if (q.bossDefeated && q.rewardClaimed && !list.length) { this.hud.setQuest(':trophy: <b>Geschafft!</b> Der Funkelwald ist gerettet!'); return; }
    if (q.bossDefeated && !q.rewardClaimed && !list.length) { this.hud.setQuest(':trophy: <b>Geschafft!</b> Hol dir deine Belohnung bei Oma Linde :person:'); return; }
    const html = list.map((t) => `<div class="qt ${t.main ? 'main' : ''} ${this.quests.st(t.id)}">${t.icon} <b>${t.title}</b><br><small>${this.quests.progressText(t)}</small></div>`).join('');
    this.hud.setQuest(html || ':quest: Neue Aufträge gibt es im Dorf – achte auf :quest:!');
  }

  /** Held schaut zum Ziel-Gegner oder zum nächsten Bewohner in der Nähe (src/data/heroDetail.js HEAD_LOOK) */
  _heroLook(p, target) {
    let pos = target && !target.dead ? target.position : null;
    if (!pos) {
      const people = this.interior ? this.interior.npcs : this.village ? this.village.npcs : this.areaNpcs;
      let best = HEAD_LOOK.npcRange;
      for (const n of people || []) {
        const d = n.position.distanceTo(p.position);
        if (d < best) { best = d; pos = n.position; }
      }
    }
    p.lookAt(pos, !!(target && !target.dead));
  }

  /**
   * Eine Figur aus npcs.json in ein Gebiet stellen (z. B. Händlerin am Handelsposten).
   * Sie atmet, winkt und dreht sich zur Figur wie die Dorfbewohner; mit A/F ansprechen → _talkTo(id).
   */
  spawnAreaNpc(id, icon, x, z, face = 0) {
    const def = npcDef(id);
    const parts = buildCharacter({ hat: null, weapon: null, shield: false, model: { npc: id } }, npcColors(id), {}, { npc: id });
    parts.ring.visible = false;
    const y = this.world.heightAt?.(x, z) || 0;
    parts.group.position.set(x, y, z);
    parts.group.rotation.y = face;
    this.world.root.add(parts.group);
    this.world.obstacles.push({ x, z, r: 0.6 });
    const n = { id, name: def?.name || id, icon, position: new THREE.Vector3(x, y, z), parts, time: Math.random() * 5 };
    this.areaNpcs.push(n);
    this.interactables.push({ pos: n.position, range: 2.6, label: `Sprechen: ${n.name}`, action: () => this._talkTo(id), npc: n });
    return n;
  }

  /**
   * Angesprochener Bewohner: redet kurz (Mund), schaut die Figur an und zeigt die Stimmung des Gesprächs
   * im Gesicht (DIALOG_MOODS); endet mit dem Gespräch. `snap`: Gesicht sofort (fürs Dialogporträt).
   */
  _npcTalk(id, mood = 'friendly', snap = false) {
    this._npcTalkEnd();
    const people = this.interior ? this.interior.npcs : this.village ? this.village.npcs : this.areaNpcs;
    const pp = this.player.position;
    const n = people.filter((q) => q.id === id).sort((a, b) => a.position.distanceToSquared(pp) - b.position.distanceToSquared(pp))[0];
    const face = n?.parts.anim?.face, M = DIALOG_MOODS[mood] || DIALOG_MOODS.friendly;
    if (!face?.ok) return;
    face.talk(true); face.express(M.face, M.amount ?? NPC_TALK.smile); face.lookAt(0, 0.1);
    if (snap) face.update(1);
    this._talking = { face, t: NPC_TALK.time };
  }

  _npcTalkEnd() {
    const f = this._talking?.face;
    if (f) { f.talk(false); f.express(null); f.lookAt(null); }
    this._talking = null;
  }

  /** Portale drehen sich, Bewohner atmen und schauen zur Figur */
  _updateAreaObjects(dt) {
    for (const p of this.portals) p.update(dt, this.time);
    if (this._talking) {   // Mund nur am Anfang bewegen; Gespräch vorbei → wieder neutral
      if ((this._talking.t -= dt) <= 0) this._talking.face.talk(false);
      if (this.state === 'play' && (this._talking.age = (this._talking.age || 0) + dt) > 0.3) this._npcTalkEnd();
    }
    for (const w of this.waypointStones) updateWaypointStone(w, dt, this.time);
    if (this.stashChest) this.stashChest.update?.(dt, this.time);
    const people = this.interior ? this.interior.npcs : this.village ? this.village.npcs : this.areaNpcs;
    if (!people.length) return;
    const pp = this.player.position;
    for (const n of people) {
      n.time += dt;
      const g = n.parts.group, body = n.parts.body;
      body.position.y = Math.sin(n.time * 2) * 0.03;
      body.scale.y = 1 + Math.sin(n.time * 2) * 0.015;
      const dx = pp.x - n.position.x, dz = pp.z - n.position.z;
      const anim = n.parts.anim;
      if (n.walking) continue;   // läuft gerade seinen Tagesablauf (Settlement.update)
      if (anim && n.id !== 'apprentice') {
        // Kommt die Figur näher, winkt der Bewohner einmal zur Begrüßung
        const dd = Math.hypot(dx, dz);
        if (dd < 3.6 && !n.greeted) { n.greeted = true; n.waveT = 1.6; }
        else if (dd > 6) n.greeted = false;
        n.waveT = (n.waveT || 0) - dt;
        anim.play(n.waveT > 0 ? 'wave' : 'idle');
      }
      anim?.update(dt); // Blender-Animation, falls vorhanden
      // Schmied und Hexe arbeiten weiter und drehen sich erst um, wenn man ganz nah ist
      const busy = n.id === 'apprentice' && !this.interior;
      if (busy && n.workTarget && Math.hypot(dx, dz) >= 3.2) {
        const want = Math.atan2(n.workTarget.x - n.position.x, n.workTarget.z - n.position.z);
        let d = want - g.rotation.y;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        g.rotation.y += d * Math.min(1, dt * 5);
      } else if (!n.fixed && Math.hypot(dx, dz) < (busy ? 3.2 : 7)) {
        // (im Haus und draußen) zur Figur drehen
        const want = Math.atan2(dx, dz);
        let d = want - g.rotation.y;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        g.rotation.y += d * Math.min(1, dt * 5);
      }
    }
    if (!this.village) return;
    const v = this.village;
    // Nach dem Sieg: Feuerwerk über dem Dorf
    if (this.quest.bossDefeated && this.state === 'play' && !this.interior) {
      this._fw = (this._fw ?? 1) - dt;
      if (this._fw <= 0) {
        this._fw = 0.8 + Math.random() * 1.6;
        const cols = [[0xff6fa8, 0xffd84d], [0x6fc8ff, 0xffffff], [0xb784ff, 0x7dff8a], [0xff9a2a, 0xffe14d]][Math.floor(Math.random() * 4)];
        this.effects.puff(new THREE.Vector3(pp.x + (Math.random() - 0.5) * 18, 7 + Math.random() * 3, pp.z - 4 - Math.random() * 8), cols);
        this.audio.play('firework');
      }
    }
    if (v.brew) v.brew.material.emissiveIntensity = 0.6 + Math.sin(this.time * 4) * 0.3;
    if (v.water) v.water.position.y = 0.65 + Math.sin(this.time * 2) * 0.02;
    if (!this.interior) { this.villageLife?.update(dt, this.time, this.player); this.settlement.update(dt, this.player); }
    else this._updateInterior(dt);
  }

  // =====================================================================
  //  Funkelwald: Zonen, Wegsteine, Fortschritt (Phase 7)
  // =====================================================================

  _updateForest() {
    const p = this.player;
    // Neue Zone betreten -> Banner
    const zone = zoneAt(p.position.z);
    if (zone !== this.zone) {
      const first = this.zone === null;
      this.zone = zone;
      this.hud.setArea(`Funkelwald · ${zone.icon} ${zone.name}`);
      if (!first) {
        this.hud.showBanner(`${zone.icon} ${zone.name}`, `Gegnerstufe ${zone.level[0]}–${zone.level[1]}`, 2.4);
        this.audio.play('unlock');
      }
    }
    this._updateBossFight();
    this._fadeArenaWebs(1 / 60);
    // Fortschritt: vom Start (z=4) bis zur Arena
    const t = (4 - p.position.z) / (4 - FOREST.arena.z);
    this.hud.setProgress(Math.max(0, Math.min(1, t)));
  }

  /** Wegsteine: beim Vorbeilaufen aktivieren; wer darauf steht, wacht nach Ohnmacht hier auf */
  _updateWaypoints() {
    const p = this.player;
    for (const w of this.waypointStones) {
      const d = w.pos.distanceTo(p.position);
      if (d > 6) continue;
      if (this.lastWaypoint !== w.id && d < 3.5) this.lastWaypoint = w.id;
      if (w.active) continue;
      setWaypointLit(w, true);
      if (!this.waypoints.includes(w.id)) this.waypoints.push(w.id);
      this.lastWaypoint = w.id;
      this.effects.sparkleUp(w.pos, 0xffc46a);
      this.effects.ring(w.pos, 3, 0xffb050);
      this.audio.play('waypoint');
      this.input.rumble(0.4, 250);
      this.quests.onWaypoint(w.id);
      this.hud.showBanner(':waypoint: Wegstein aktiviert!', `${w.icon} ${w.name} – hierher kannst du jetzt reisen`, 2.8);
      this._refreshLabels();
      this._save(false);
    }
  }

  /**
   * Weltkarte öffnen. travel = true an der Reisestation (A reist), sonst nur ansehen (Pausenmenü).
   * `back` läuft beim Schließen (z. B. zurück ins Pausenmenü).
   */
  /** Neu freigeschaltete Gebiete, die man auf der Weltkarte noch nicht gesehen hat (Nebel zieht ab) */
  _revealAreas() {
    const out = GEBIETE.filter((g) => g.status === 'gesperrt' && this.areaOpen(g.id) && !this.areasSeen.has(g.id)).map((g) => g.id);
    for (const id of out) this.areasSeen.add(id);
    return out;
  }

  _openWorldMap(travel = false, back = null) {
    this.state = 'worldmap';
    this.hud.root.classList.add('hidden-hud');
    this.hud.setPrompt(null);
    this.worldMap.open({
      travel, current: this.world.areaId,
      areas: worldAreas((id) => this.areaOpen(id)),
      reveal: this._revealAreas(),
      info: (id) => this._areaInfo(id),
      onTravel: (id) => this.travel(id, 'start', () => this.effects.sparkleUp(this.player.position, 0xffc46a)),
      onClose: () => { if (back) back(); else this._closeMenu(); },
      sound: (n) => this.audio.play(n),
    });
    this.audio.play('paper');
  }

  /** Infos zu einem Gebiet für das Seitenfeld der Weltkarte */
  _areaInfo(id) {
    const g = gebietById(id);
    const wps = WAYPOINT_LIST.filter((w) => w.area === id);
    const quests = QUESTS.filter((q) => ['active', 'ready'].includes(this.quests.st(q.id))
      && (this.quests.st(q.id) === 'ready' ? this.quests.targetOf(q)?.area : q.area || q.where?.area || this.quests.targetOf(q)?.area) === id)
      .map((q) => `${q.icon} ${q.title}`);
    return {
      preview: g?.vorschaubild ? AREA_PREVIEWS[g.vorschaubild] : null,
      waypoints: [wps.filter((w) => this.waypoints.includes(w.id)).length, wps.length],
      quests,
      boss: g?.boss ? !!this.quest[g.boss.key] : null,
      bossName: g?.boss?.name || '',
      unlock: g?.status === 'gesperrt' ? bedingungText(g.freischaltBedingung) : null,
      // noch nicht gerettete Leute: gefundene mit Namen, unentdeckte als „?“
      rescue: RESCUE_NPCS.some((r) => r.herkunft === id) ? RESCUE_NPCS.filter((r) => r.herkunft === id && !this.settlement.rescued(r.id))
        .map((r) => (this.settlement.npc[r.id].found ? `${r.icon} ${r.name}` : ':quest_done:')) : null,
    };
  }

  /** Große Karte öffnen. Mit `fromWaypoint`: Reise-Modus (Ziel wählen, A = hinreisen) */
  _openMap(fromWaypoint = null) {
    const p = this.player;
    this.state = 'map';
    this.hud.root.classList.add('hidden-hud');
    this.hud.setPrompt(null);
    const travel = fromWaypoint ? {
      from: fromWaypoint,
      dests: WAYPOINT_LIST.filter((w) => this.waypoints.includes(w.id)),
      onPick: (w) => {
        this._closeMap();
        this.lastWaypoint = w.id;
        this.travel(w.area, arrivalAt(w), () => this.effects.sparkleUp(this.player.position, 0xffc46a));
      },
    } : null;
    this.mapScreen.open({
      areaId: this.world.areaId,
      areaName: (id) => AREAS[id].name,
      getArea: (id) => this.mapData.areas[id],
      symbols: (id) => this._mapSymbols(id, false),
      player: { x: p.position.x, z: p.position.z, angle: p.mesh.rotation.y, areaId: this.world.areaId },
      travel,
      sound: (n) => this.audio.play(n),
      onClose: () => this._closeMap(),
    });
    this.audio.play(fromWaypoint ? 'portal' : 'paper');
  }

  _closeMap() {
    this.mapScreen.close();
    this._closeMenu();
  }

  /** Symbole für Karte (mini = false) und Minikarte (mini = true) */
  _mapSymbols(areaId, mini) {
    const out = [];
    for (const w of WAYPOINT_LIST) {
      if (w.area !== areaId || w.hidden) continue;
      const on = this.waypoints.includes(w.id);
      out.push({ x: w.x, z: w.z, icon: ':waypoint:', wpId: w.id, dim: !on, ring: on ? 'rgba(255,200,110,.95)' : null,
        label: on ? w.name : 'Wegstein' });
    }
    if (areaId === this.world.areaId) {
      for (const pt of this.portals) out.push({ x: pt.position.x, z: pt.position.z, icon: ':portal:', label: (pt.label || '').replace(/^\S+\s/, '') });
    } else if (areaId === 'village') {
      out.push({ x: AREAS.village.portal.x, z: AREAS.village.portal.z, icon: ':portal:', label: 'Funkelwald' });
    }
    if (areaId === 'village') {
      const ts = VILLAGE.travelStation;
      out.push({ x: ts.x, z: ts.z, icon: ':map:', label: 'Reisestation (Weltkarte)' });
      out.push(...this.settlement.mapSymbols(mini));
    }
    if (areaId === 'village' && !mini) {
      for (const b of VILLAGE.buildings) {
        const sign = DOOR_SIGNS[b.id];
        out.push({ x: b.x, z: b.z, icon: sign ? sign.split(' ')[0] : ':home:', label: b.name.replace(/„.*“/, '').trim() });
      }
    }
    if (areaId === 'forest') {
      const a = FOREST.arena;
      out.push({ x: forestPathX(a.z), z: a.z, icon: ':boss:', label: 'Kribbelbeins Reich' });
    } else if (areaId !== 'village') out.push(...(loadedArea(areaId)?.mapSymbols?.(mini) || []));
    if (areaId !== 'village') {
      for (const h of housesIn(areaId)) {
        const done = houseCleared(this.quest, h.id) && (this.quest.openedChests || []).includes(`house_${h.id}`);
        out.push({ x: h.x, z: h.z, icon: h.icon, dim: done, label: done ? `${h.name} (leer)` : h.name });
      }
    }
    if (areaId !== 'village') out.push(...this.rescue.mapSymbols(areaId, mini), ...this.services.chestSymbols(areaId), ...this.services.mapSymbols(areaId), ...this.encounters.mapSymbols(areaId));
    out.push(...this._questSymbols(areaId, mini));
    // Minikarte: Gegner in der Nähe als rote Punkte
    if (mini && areaId === this.world.areaId) {
      for (const e of this.enemies.enemies) {
        if (e.dead || e.position.distanceTo(this.player.position) > 32) continue;
        out.push({ x: e.position.x, z: e.position.z, dot: e.isBoss ? '#a02a8a' : '#d8432f', size: e.isBoss ? 10 : 5 });
      }
    }
    return out;
  }

  /** Auftragssymbole (füllt das Auftragssystem) */
  _questSymbols(areaId) { return this.quests.symbols(areaId); }

  /** Karte aufdecken + Minikarte zeichnen (jedes Bild im Spiel) */
  _updateMap(dt) {
    const p = this.player, id = this.world.areaId;
    if (!this.interior) this.mapData.reveal(id, p.position.x, p.position.z);
    this.minimap.show(!this.interior);
    this.minimap.update(dt, this.mapData.areas[id], this._mapSymbols(id, true),
      { x: p.position.x, z: p.position.z, angle: p.mesh.rotation.y });
  }

  // =====================================================================
  //  Endboss: Königin Kribbelbein (Phase 8)
  // =====================================================================

  /** Am Spinnennetz-Tor: bereit für den Kampf? */
  _gateMenu() {
    const again = this.quest.bossDefeated;
    this._showMenu({
      icon: ':spider:', title: 'Kribbelbeins Reich',
      text: again
        ? 'Die Königin ist zurück und will eine Revanche! Noch einmal kämpfen? (wieder mit toller Beute)'
        : `Hinter dem Netz wartet <b>Königin Kribbelbein</b>.<br>Rote Flächen am Boden zeigen ihre Angriffe – raus da oder ${this.hud.btn('dodge')} ausweichen!<br>
           <small>Tipp: Nimm genug Tränke mit. Empfohlen ab Level ${BOSS.recommended}, du bist Level ${this.player.level}.</small>`,
      focus: 0,
      options: [
        { label: ':swords: Netz zerreißen – los geht’s!', action: () => { this.menu.close(); this._openGate(); } },
        { label: ':back: Noch nicht', action: () => this.menu.close() },
      ],
    });
  }

  _openGate() {
    const f = this.forest, bf = this.bossFight;
    setGate(this.world, f.gate, true);
    this.interactables.splice(this.interactables.indexOf(this.gateIt), 1);
    this._refreshLabels();
    bf.state = 'open';
    this.effects.puff(f.gate.pos, [0xffffff, 0xe8dcff]);
    this.audio.play('chest');
    this.hud.toast('Das Netz reißt! Geh in die Arena …');
  }

  _updateBossFight() {
    const bf = this.bossFight, f = this.forest;
    if (!bf) return;
    const p = this.player;
    // Arena: Funkelwald (Netz-Tor) oder ein anderes Gebiet (bf.center/bf.radius/bf.cfg vom Szenen-Modul)
    const center = bf.center || f.arenaCenter, cfg = bf.cfg || BOSS;
    const introKey = bf.introKey || 'bossIntroSeen';
    const inArena = p.position.distanceTo(center) < (bf.radius || FOREST.arena.radius) - 2;
    if (bf.state === 'open' && inArena) {
      // Kampf beginnt: Tor schließt sich hinter der Figur, die Königin seilt sich ab
      bf.state = 'fighting';
      if (!bf.cfg) {
        setGate(this.world, f.gate, false);
        f.gate.web.material.color.setHex(0xff9ad0);
      }
      const level = Math.max(cfg.level, p.level);
      // Intro: beim ersten Mal mit Kamerafahrt, bei späteren Versuchen kurz (A überspringt)
      bf.boss = this.enemies.spawnBoss(center, level, { shortIntro: !!this.quest[introKey], cfg: bf.cfg, power: attackPower(p.stats),
        arena: bf.arena, wall: bf.wall, cold: this.cold });
      this.quest[introKey] = true;
      bf.showBar = false;
      bf.camK = 0;
      this.rig.zoomTarget = cfg.camZoom || 1.3;
      this.music.setTrack('boss'); this.music.setBirds(null);
      this.audio.play('rumble');
      this.input.rumble(0.5, 400);
    }
    if (bf.state === 'fighting') this.hud.setBoss(bf.showBar ? bf.boss : null);
    // Phase 3 wird es dunkel, nach dem Sieg heller als vorher
    const boss = bf.boss;
    const gloom = boss ? boss.gloom : 0;
    bf.bright = Math.max(0, (bf.bright || 0) - (bf.state === 'won' ? 0.0015 : 0.02));
    this._arenaLight(gloom * 0.45 - (bf.bright || 0) * 0.25);
  }

  /** Arena-Licht: k > 0 dunkler, k < 0 heller (Sonne + Himmelslicht) */
  _arenaLight(k) {
    const w = this.world;
    if (!w.sun || !w.hemi) return;
    if (this._lightBase === undefined || this._lightWorld !== w) {
      this._lightBase = { sun: w.sun.intensity, hemi: w.hemi.intensity };
      this._lightWorld = w;
    }
    if (Math.abs(k - (this._lightK || 0)) < 1e-4) return;
    this._lightK = k;
    w.sun.intensity = this._lightBase.sun * (1 - k);
    w.hemi.intensity = this._lightBase.hemi * (1 - k * 0.8);
  }

  /**
   * Intro des Bosskampfs: Kamera schwenkt hoch zu den Baumkronen, folgt der Königin beim Abseilen
   * und kehrt zur Spielkamera zurück. Die Figur steht still. A (Angriff/Bestätigen) überspringt.
   * @returns {boolean} true, solange das Intro läuft
   */
  _bossIntro(dt) {
    const bf = this.bossFight, boss = bf?.boss;
    if (!boss || bf.state !== 'fighting' || boss.state !== 'intro') return false;
    if (this.input.pressed('attack') || this.input.pressed('confirm') || this.input.pressed('interact')) {
      boss.skipIntro();
      return false;
    }
    const p = this.player;
    p.update(dt, NO_INPUT, null, this.world);
    this.enemies.update(dt, p, this.rig.camera, () => {});
    this.world.followTarget(p.position);
    // Kamera: Mitte zwischen Figur und Königin; beim langen Intro tief und nach oben schauend
    const mid = this._camT.copy(p.position).lerp(boss.position, 0.5);
    this.rig.update(dt, mid);
    if (!boss.introShort) {
      const t = boss.introT, D = boss.introDur;
      const k = Math.min(1, t / 0.8) * Math.min(1, Math.max(0, (D - t) / 0.9));
      bf.camK = k * k * (3 - 2 * k);
      const cam = this.rig.camera;
      const dir = p.position.clone().sub(boss.position).setY(0).normalize();
      const IC = bf.cfg?.introCam || { dist: 15, height: 3.2, lookY: 1.6 };   // großer Boss: weiter weg, höher schauen
      const low = boss.position.clone().addScaledVector(dir, IC.dist).setY(IC.height);
      const look = new THREE.Vector3(boss.position.x, Math.max(0, boss.jumpY) + IC.lookY, boss.position.z);
      const normalLook = new THREE.Vector3(this.rig.focus.x, this.rig.focus.y + 0.8, this.rig.focus.z);
      cam.position.lerp(low, bf.camK);
      cam.lookAt(normalLook.lerp(look, bf.camK));
    }
    this.hud.update(dt, p, this.enemies.defeated);
    this.hud.updateWorldLabels(this.rig.camera, p.position);
    return true;
  }

  /** Ereignisse des Bosses: Sound, Wackeln, Staub, Licht, Banner */
  _bossEvent(ev) {
    const bf = this.bossFight;
    if (!bf || bf.state !== 'fighting') {
      if (ev.type === 'land' || ev.type === 'bossLand') this.audio.play('thump');
      return;
    }
    const fx = this.effects;
    switch (ev.type) {
      case 'bossLand':
        this.audio.play('thump'); this.audio.play('skitter');
        fx.impact.dustCloud(ev.at, ev.radius, 0xb8a88a);
        fx.ring(ev.at, ev.radius, 0xd8c8b0);
        if (ev.big) { fx.impact.shockwave(ev.at, ev.radius * 1.2, 0xe8dcc8); this.rig.shake(0.63); this.input.rumble(1, 300); }
        break;
      case 'introName':
        bf.showBar = true;
        if (bf.cfg) this.hud.showBanner(`${bf.cfg.icon} ${bf.cfg.name}`, bf.cfg.title, 2.6);
        else this.hud.showBanner(':spider: Königin Kribbelbein', 'Herrin des Spinnenwegs', 2.6);
        this.audio.play('rumble');
        break;
      case 'hiss': this.audio.play('hiss'); this.audio.play('click'); if (ev.big) { this.rig.shake(0.35); this.input.rumble(0.6, 400); } break;
      case 'roar': this.audio.play('hiss'); this.rig.shake(0.5); this.input.rumble(0.8, 500); break;
      case 'land': this.audio.play('thump'); if (ev.big) { this.rig.shake(0.63); this.input.rumble(1, 300); } break;
      case 'telegraph':
        this.audio.play(ev.attack === 'web' ? 'web' : ev.attack === 'spit' ? 'click' : 'warn');
        if (ev.attack === 'lunge' || ev.attack === 'sweep') this.audio.play('hiss', 0.5);
        break;
      case 'skitter': this.audio.play('skitter', 0.7); break;
      case 'lunge': this.audio.play('whooshHeavy'); break;
      case 'leap': this.audio.play('jump'); break;
      case 'snap': this.audio.play('click'); this.rig.shake(0.25); break;
      case 'sweep': fx.ring(ev.at, (bf.cfg || BOSS).sweep.range, 0xff8a5a); this.audio.play('whooshHeavy'); this.rig.shake(0.3); break;
      case 'spit': this.audio.play('spit'); break;
      case 'splat':
        this.audio.play('splat', 0.8);
        fx.puff(new THREE.Vector3(ev.at.x, 0.3, ev.at.z), [0x8fd14f, 0xb8f070, 0x5fae38]);
        break;
      case 'steam':
        fx._emit(ev.at.x + (Math.random() - 0.5) * 1.6, 0.2, ev.at.z + (Math.random() - 0.5) * 1.6,
          { life: 0.9, vx: 0, vy: 1.4, vz: 0, size: 0.5, color: 0x7fb84a, drag: 1 });
        break;
      case 'rain':
        for (const at of ev.at) {
          fx.rain(at, ev.radius, ev.color || 0xffffff); fx.ring(at, ev.radius, ev.color || 0xe8dcff);
          if (ev.spines) fx.dust(at, 6);
        }
        this.audio.play('thump'); this.rig.shake(0.28);
        break;
      case 'summon': this.hud.toast(bf.cfg?.text.summon || 'Spinnchen, zu Hilfe! :spider:'); break;
      // --- Sandtyrann ---
      case 'sting':
        this.audio.play('thump'); this.audio.play('splat', 0.7);
        fx.ring(ev.at, (bf.cfg || BOSS).sting?.radius || 2, 0xffa040);
        fx.puff(new THREE.Vector3(ev.at.x, 0.3, ev.at.z), [0xffb050, 0xd8bc88, 0xff7a1a]);
        fx.dust(ev.at, 10);
        this.rig.shake(0.45); this.input.rumble(0.8, 250);
        break;
      case 'burrow': this.audio.play(ev.out ? 'thump' : 'rumble'); this.rig.shake(ev.out ? 0.5 : 0.3); this.input.rumble(0.6, 350); break;
      case 'quake': this.rig.shake(0.12 + ev.k * 0.3); this.input.rumble(0.3 + ev.k * 0.4, 200); if (Math.random() < 0.4) this.audio.play('rumble', 0.5); break;
      case 'spines': this.audio.play('whooshHeavy'); break;
      case 'phase': {
        const txt = (bf.cfg?.text.phase || { 2: ['Phase 2!', 'Ihre Augen glühen – sie ruft ihre Spinnchen!'], 3: ['Phase 3!', 'Es wird dunkel – die Netze ziehen sich zusammen!'] })[ev.phase];
        this.hud.showBanner(`:warning: ${txt[0]}`, txt[1], 2.6);
        this.audio.play('rumble'); this.rig.shake(0.84); this.input.rumble(1, 600);
        break;
      }
      // --- Gletscherherz ---
      case 'golemRoar':
        this.audio.play('yetiRoar', ev.small ? 0.6 : 1); this.audio.play('rumble', ev.big ? 1 : 0.5);
        this.rig.shake(ev.big ? 0.6 : 0.3); this.input.rumble(ev.big ? 0.9 : 0.5, 450);
        break;
      case 'golemStep': this.audio.play('thump', 0.5); this.rig.shake(0.08); fx.dust(ev.at, 5, { colors: [0xffffff, 0xeef3f7], low: true }); break;
      case 'wallBreak':
        this.audio.play('shatter'); this.audio.play('iceCrack'); this.audio.play('crumble');
        fx.impact.shockwave(ev.at, 6, 0xdff4ff); this.rig.shake(0.8); this.input.rumble(1, 600);
        break;
      case 'golemSlam':
        this.audio.play(ev.small ? 'thump' : 'wumms'); this.audio.play('iceCrack', 0.8);
        fx.impact.dustCloud(ev.at, ev.radius, 0xe8f2fa);
        if (!ev.small) fx.impact.shockwave(ev.at, ev.radius * 1.3, 0xdff4ff);
        this.rig.shake(ev.small ? 0.35 : 0.6); this.input.rumble(0.9, 300);
        break;
      case 'golemImpact':
        this.audio.play(ev.snow ? 'avalanche' : 'shatter', 0.8); this.audio.play('thump');
        fx.ring(ev.at, ev.radius, 0xffffff);
        this.rig.shake(0.4); this.input.rumble(0.6, 250);
        break;
      case 'golemThrow': this.audio.play('whooshHeavy'); this.audio.play('grunt'); break;
      case 'golemBreath': this.audio.play('frostBreath'); this.audio.play('gust', 0.8); break;
      case 'golemStorm':
        this.hud.toast(bf.cfg.text.storm); this.audio.play('frostWail'); this.audio.play('gust');
        break;
      case 'golemAvalanche': this.audio.play('avalanche'); this.rig.shake(0.3); break;
      case 'golemNova':
        this.audio.play('iceBurst'); this.audio.play('shatter');
        fx.impact.shockwave(ev.at || bf.boss.position, bf.cfg.nova.outer, 0x9fe8ff);
        this.rig.shake(0.7); this.input.rumble(1, 500);
        break;
      case 'stuck': this.hud.toast(bf.cfg.text.stuck); this.audio.play('iceCrack'); break;
      case 'golemFree': this.audio.play('crumble'); this.audio.play('grunt'); this.rig.shake(0.25); break;
      case 'plates':
        this.hud.toast(bf.cfg.text.plates); this.audio.play('shatter'); this.audio.play('iceBurst', 0.7);
        this.rig.shake(0.5);
        break;
      case 'regrow': this.hud.toast(bf.cfg.text.regrow); this.audio.play('iceClink'); break;
      case 'iceSpikeUp': if (Math.random() < 0.5) this.audio.play('iceSpikes', 0.5); this.rig.shake(0.1); break;
      case 'golemCollapse':
        this.audio.play('crumble'); this.audio.play('shatter'); this.audio.play('avalanche');
        this.rig.shake(0.9); this.input.rumble(1, 900);
        break;
      // --- Besiegt ---
      case 'dying':
        bf.showBar = false;
        this.hud.setBoss(null);
        for (const m of bf.boss.minions.alive) m.dead = true;
        this.music.setTrack(null);
        this.audio.play('hiss'); this.audio.play('rumble');
        this.rig.shake(0.5); this.input.rumble(0.8, 600);
        break;
      case 'eyeOut':
        this.audio.play('eyeOut');
        for (let i = 0; i < 6; i++) {
          fx._emit(ev.at.x, ev.at.y, ev.at.z, { life: 0.7, vx: (Math.random() - 0.5) * 1.5, vy: 0.8 + Math.random(), vz: (Math.random() - 0.5) * 1.5,
            size: 0.3, color: bf.cfg ? 0xffc04a : 0xff7a3a, drag: 2 });
        }
        break;
      case 'dissolve':
        this.audio.play('dissolve');
        bf.bright = 1;
        bf.websFade = 1;
        break;
      case 'motes':
        for (let i = 0; i < 4; i++) {
          const a = Math.random() * Math.PI * 2, r = Math.random() * 2.6;
          fx._emit(ev.at.x + Math.cos(a) * r, 0.5 + Math.random() * 1.8, ev.at.z + Math.sin(a) * r, {
            life: 1.6 + Math.random(), vx: 0, vy: 0.8 + Math.random() * 1.2, vz: 0, size: 0.28 + Math.random() * 0.2,
            color: [0xfff2c8, 0xffd27a, 0xe8f4ff][i % 3], drag: 0.6 });
        }
        break;
    }
  }

  /** Arena-Netze lösen sich nach dem Sieg auf */
  _fadeArenaWebs(dt) {
    const bf = this.bossFight, webs = this.forest?.arenaWebs;
    if (!bf?.websFade || !webs) return;
    bf.websFade = Math.max(0, bf.websFade - dt * 0.6);
    for (const w of webs) {
      if (!w.material.userData.own) { w.material = w.material.clone(); w.material.userData.own = true; }
      w.material.opacity = 0.8 * bf.websFade;
      w.visible = bf.websFade > 0;
    }
  }

  /** Sieg! */
  _bossDefeated(boss) {
    if (this.bossFight?.cfg) { this._areaBossDefeated(boss); return; }
    const p = this.player, bf = this.bossFight, f = this.forest;
    const first = !this.quest.bossDefeated;
    bf.state = 'won';
    this.hud.setBoss(null);
    this.rig.zoomTarget = 1;
    // Übrige Spinnchen verpuffen mit (werden im nächsten Frame normal entfernt)
    for (const m of boss.minions.alive) m.dead = true;
    // Kein Konfetti: sie ist schon zu Staub und Lichtpunkten zerfallen (Boss._updateDying), die Arena wird hell
    const at = boss.position.clone();
    this.audio.play('victory');
    this.music.setTrack('victory');
    this.input.rumble(0.6, 500);
    // Garantierte Beute + XP
    this.loot.bossDrop(at, boss.level);
    const bossXp = enemyXp('boss', BOSS.level, p.level);
    this.effects.number(at, `+${bossXp} XP`, 'xp');
    Stats.xp('boss', 'Königin Kribbelbein', bossXp);
    if (p.gainXp(bossXp) > 0) this._levelUp();
    // Aufgabe erfüllt, Tor auf, Heimweg-Portal in der Mitte
    this.quest.bossDefeated = true;
    setTimeout(() => this._checkAreaUnlocks(), 6000);
    this.quests.onBossDefeated();
    setGate(this.world, f.gate, true);
    this._addPortal({ x: f.arenaCenter.x, z: f.arenaCenter.z - 5 }, 0xffd23a, ':home: Heimreise', 'Reisen: Dorf Sonnental',
      () => this.travel('village', AREAS.village.arrive));
    this._refreshLabels();
    setTimeout(() => this.hud.showBanner(':trophy: Gewonnen! :trophy:',
      first ? 'Kribbelbein ist zu Staub zerfallen, ihre Netze lösen sich auf. Der Funkelwald ist gerettet!' : 'Revanche gewonnen! Wieder tolle Beute!', 5), 900);
    this._save(false);
  }

  /** Sieg über den Boss eines anderen Gebiets (z. B. Sandtyrann Glutstachel): Beute, XP, Heimweg-Portal */
  _areaBossDefeated(boss) {
    const p = this.player, bf = this.bossFight, cfg = bf.cfg;
    const first = !this.quest[bf.doneKey];
    bf.state = 'won';
    this.hud.setBoss(null);
    this.rig.zoomTarget = 1;
    for (const m of boss.minions.alive) m.dead = true;
    const at = boss.position.clone();
    this.audio.play('victory');
    this.music.setTrack('victory');
    this.input.rumble(0.6, 500);
    this.loot.bossDrop(at, boss.level, cfg.drop);
    // Quest-Gegenstand (z. B. Herzsplitter): leuchtender Kristall zum Aufsammeln
    if (cfg.text.shard && !this.quest[cfg.shardKey || 'heartShard']) {
      this.loot.dropQuestItem(at.clone().add(new THREE.Vector3(0, 0, 2)), { color: 0x6fd0ff, onPick: () => {
        this.quest[cfg.shardKey || 'heartShard'] = true;
        const q = this.quests.deliveriesFor('elder').find((x) => x.target.needs === (cfg.shardKey || 'heartShard'));
        this.hud.showBanner(`:el_frost: ${cfg.text.shard}`, q ? `Bring ihn zu Oma Linde nach Sonnental` : 'Quest-Gegenstand erhalten', 3);
        this.audio.play('questReady');
        this._refreshLabels();
        this._save(false);
      } });
    }
    const bossXp = enemyXp('boss', cfg.level, p.level);
    this.effects.number(at, `+${bossXp} XP`, 'xp');
    Stats.xp('boss', cfg.name, bossXp);
    if (p.gainXp(bossXp) > 0) this._levelUp();
    this.quest[bf.doneKey] = true;
    this.quests.onBossDefeated(bf.area);
    if (first) { p.inventory.gold += cfg.reward.gold; this.effects.number(at.clone().setY(2), `+${cfg.reward.gold} :coin:`, 'gold'); }
    setTimeout(() => this._checkAreaUnlocks(), 6000);
    this._addPortal({ x: bf.center.x, z: bf.center.z - 5 }, 0xffd23a, ':home: Heimreise', 'Reisen: Dorf Sonnental',
      () => this.travel('village', AREAS.village.arrive));
    this._refreshLabels();
    setTimeout(() => this.hud.showBanner(':trophy: Gewonnen! :trophy:', first ? cfg.text.win : cfg.text.rematch, 5), 900);
    this._save(false);
  }

  /** Oma Linde bedankt sich und gibt eine Belohnung */
  _elderReward() {
    const p = this.player, R = BOSS.reward;
    this._showMenu({
      icon: ':person:', title: 'Oma Linde',
      text: `„${p.name}, du hast es geschafft! Königin Kribbelbein ist weg und alle Tiere im Funkelwald sind wieder fröhlich.
        Das ganze Dorf feiert dich! Hier, das ist für dich:“<br><b>:coin: ${R.gold} Gold</b> und <b style="color:#ff9a2a">ein legendärer Helm</b>`,
      options: [{ label: ':celebrate: Danke, Oma Linde!', action: () => {
        this.quest.rewardClaimed = true;
        if (this.quests.st('kribbelbein') !== 'done') this.quests.finish('kribbelbein');
        p.inventory.gold += R.gold;
        const helm = generateItem({ level: Math.max(p.level, BOSS.level), rarity: 'legendary', slot: 'helm', classId: p.classId });
        if (!p.inventory.add(helm)) this.loot.dropItem(helm, p.position);
        this.menu.close();
        this.effects.levelUp(p.position);
        this.audio.play('victory');
        this.hud.showBanner(':gift: Belohnung!', `+${R.gold} :coin: · ${helm.name}`, 3);
        this._refreshLabels();
        this._save(false);
      } }],
    });
  }

  // =====================================================================
  //  Aufträge (Quests)
  // =====================================================================

  /** Gespräch mit einem Auftraggeber: true, wenn ein Auftrags-Dialog übernommen hat */
  _questTalk(id) {
    const Q = this.quests, G = QUEST_GIVERS[id];
    if (!G || (id === 'elder' && !this.quest.talkedToElder)) return false;
    const deliveries = Q.deliveriesFor(id);
    if (deliveries.length) { this._questDialog(id, deliveries[0], 'deliver'); return true; }
    const f = Q.forGiver(id);
    if (f.ready) {
      if (f.ready.id === 'kribbelbein') { this._elderReward(); return true; }
      this._questDialog(id, f.ready, 'done');
      return true;
    }
    if (f.offer && !((this._questLater[id] || 0) > this.time)) { this._questDialog(id, f.offer, 'offer'); return true; }
    // Paul und Konrad haben sonst nichts zu sagen: Erinnerung an den laufenden Auftrag
    if (f.active && (id === 'paul' || id === 'konrad')) { this._questDialog(id, f.active, 'active'); return true; }
    return false;
  }

  /** Hat der NPC sonst noch ein Menü (Laden, Tränke …)? Dann führt „Später“ dorthin */
  _hasOwnMenu(id) { return ['smith', 'witch', 'host', 'elder', 'samira', 'ruben', 'hedda', 'gunnar', 'board'].includes(id) || this.services.isSettler(id) || this.encounters.isEncounter(id); }

  _questDialog(npcId, q, mode) {
    const G = QUEST_GIVERS[npcId];
    this.state = 'dialog';
    this.hud.root.classList.add('hidden-hud');
    this.hud.setPrompt(null);
    const close = () => { this.questDialog.close(); this._closeMenu(); };
    const later = () => {
      this._questLater[npcId] = this.time + 0.5;
      this.questDialog.close();
      this._closeMenu();
      if (this._hasOwnMenu(npcId)) this._talkTo(npcId);
    };
    let text, extra = '', buttons;
    if (mode === 'offer') {
      text = q.text.offer;
      extra = `<b>Belohnung:</b> ${this._rewardPreview(q)}`;
      buttons = [
        { label: ':confirm: Annehmen', primary: true, action: () => { close(); this._acceptQuest(q); } },
        { label: ':time: Später', action: later },
      ];
    } else if (mode === 'active') {
      text = q.text.active;
      extra = `<b>Ziel:</b> ${this.quests.progressText(q)}`;
      buttons = [{ label: ':confirm: Mach ich!', primary: true, action: close }];
    } else {
      text = q.text.done;
      buttons = [{ label: mode === 'deliver' ? `${q.thing.icon} Übergeben` : ':gift: Belohnung annehmen', primary: true,
        action: () => { this.questDialog.close(); this._questReward(q); } }];
    }
    this._npcTalk(npcId, q.mood || QUEST_MOOD[mode], true);   // Gesicht passend zur Lage, auch im Porträt
    this.questDialog.open({ name: G.name, icon: G.icon, portrait: this._portrait(npcId), questTitle: q.title,
      text: `„${text}“`, extra, buttons, sound: (n) => this.audio.play(n) });
  }

  _rewardPreview(q) {
    const r = q.reward || {}, out = [];
    if (r.gold) out.push(`:coin: ${r.gold}`);
    if (r.xp) out.push(`:xp: ${r.xp} XP`);
    if (r.skillPoint) out.push(`:skillpoint: ${r.skillPoint} Skillpunkt`);
    if (r.potions?.health) out.push(`:potion_life: ${r.potions.health}× Leben`);
    if (r.potions?.mana) out.push(`:jar: ${r.potions.mana}× Mana`);
    if (r.item) out.push(`<span class="r-${r.item.rarity}">${RARITIES[r.item.rarity].name}${r.item.slot === 'weapon' ? 'e Waffe' : 'es Ausrüstungsteil'}</span>`);
    if (r.luck) out.push(':clover: Glücksstein');
    return out.join(' · ') || 'Ein großes Dankeschön!';
  }

  _acceptQuest(q) {
    this.quests.accept(q.id);
    this.audio.play('questNew');
    this.hud.showBanner(`:quest: Neuer Auftrag: ${q.title}`, q.where?.hint ? `${q.goal} – ${q.where.hint}` : q.goal, 3.2);
    this._refreshLabels();
    this._save(false);
  }

  /** Auftrag fertig (zurück zum Auftraggeber) */
  _questReady(q) {
    this.audio.play('questReady');
    this.input.rumble(0.4, 200);
    if (q.type !== 'boss') this.hud.showBanner(`:confirm: ${q.title}`, q.turnIn ? `Geschafft! ${q.turnIn.text}` : `Geschafft! Zurück zu ${QUEST_GIVERS[q.giver].name}`, 2.8);
    this._refreshLabels();
  }

  _questProgress() { this._updateQuestHud(); }

  /** Belohnung verteilen und im Fenster zeigen (mit Fanfare) */
  _questReward(q) {
    this.board.prepareReward(q);   // Aufträge der Tafel: XP mit XP-Abzug
    const p = this.player, r = this.quests.makeReward(q);
    this.quests.finish(q.id);
    p.inventory.gold += r.gold;
    if (r.potions) for (const k of ['health', 'mana']) p.potions[k] = Math.min(INVENTORY.maxPotions, p.potions[k] + (r.potions[k] || 0));
    if (r.luck) this.quest.luck = true;
    if (r.skillPoint) p.skillPoints += r.skillPoint;   // manche Aufträge schenken einen Punkt für den Fertigkeitsbaum
    for (const it of r.items) { Stats.item('quest', it.rarity); if (!p.inventory.add(it)) this.loot.dropItem(it, p.position); }
    if (r.xp) Stats.xp('quest', q.id, r.xp);
    const ups = r.xp ? p.gainXp(r.xp) : 0;
    if (ups > 0) this._levelUp(false);   // Anzeige gleich richtig, auch wenn das Fenster mit Esc/B zugeht
    this.audio.play('questDone');
    this.effects.levelUp(p.position);
    this.input.rumble(0.6, 350);
    const lines = [];
    if (r.gold) lines.push(`<div class="rw-line">:coin: <b>${r.gold}</b> Gold</div>`);
    if (r.xp) lines.push(`<div class="rw-line">:xp: <b>${r.xp}</b> Erfahrung</div>`);
    if (r.skillPoint) lines.push(`<div class="rw-line">:skillpoint: <b>${r.skillPoint}</b> Skillpunkt <small>für den Fertigkeitsbaum</small></div>`);
    if (r.potions?.health) lines.push(`<div class="rw-line">:potion_life: <b>${r.potions.health}</b> Lebenstränke</div>`);
    if (r.potions?.mana) lines.push(`<div class="rw-line">:jar: <b>${r.potions.mana}</b> Manatränke</div>`);
    for (const it of r.items) lines.push(`<div class="rw-line rw-item">${iconHtml(it, 56)} <span class="r-${it.rarity}">${it.name}</span></div>`);
    if (r.luck) lines.push('<div class="rw-line">:clover: <b>Glücksstein</b> <small>– du findest ab jetzt mehr Schätze!</small></div>');
    this._showMenu({
      icon: ':trophy:', title: `Auftrag erfüllt: ${q.title}`,
      text: `<div class="rw-list">${lines.join('') || '<div class="rw-line">:heart: Ein dickes Dankeschön!</div>'}</div>`,
      options: [{ label: ':celebrate: Super!', action: () => { this.menu.close(); if (ups > 0) this._levelUp('only'); } }],
    });
    this._refreshLabels();
    this._save(false);
  }

  /** Porträt eines Bewohners: kurz aus der 3D-Szene von vorn gerendert */
  _portrait(id) {
    const list = [...(this.interior?.npcs || []), ...(this.village?.npcs || []), ...this.areaNpcs];
    const n = list.find((q) => q.talk === id || q.id === id);
    if (!n) return null;
    try {
      const obj = n.parts.group;
      obj.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(obj);
      const h = box.max.y - box.min.y;
      const face = new THREE.Vector3(n.position.x, box.max.y - h * 0.16, n.position.z);
      // von der Seite der Figur aus (die Bewohner drehen sich zu ihr)
      const pp = this.player.position;
      const yaw = Math.atan2(pp.x - n.position.x, pp.z - n.position.z);
      const cam = new THREE.PerspectiveCamera(24, 1, 0.05, 30);
      cam.position.set(face.x + Math.sin(yaw) * h * 1.05, face.y + h * 0.03, face.z + Math.cos(yaw) * h * 1.05);
      cam.lookAt(face.x, face.y - h * 0.04, face.z);
      const S = 256, rt = new THREE.WebGLRenderTarget(S, S, { colorSpace: THREE.SRGBColorSpace });
      const pm = this.player.mesh.visible;
      this.player.mesh.visible = false;
      const prev = this.renderer.getRenderTarget();
      this.renderer.setRenderTarget(rt);
      this.renderer.render(this.scene, cam);
      const px = new Uint8Array(S * S * 4);
      this.renderer.readRenderTargetPixels(rt, 0, 0, S, S, px);
      this.renderer.setRenderTarget(prev);
      rt.dispose();
      this.player.mesh.visible = pm;
      const c = document.createElement('canvas'); c.width = c.height = S;
      const ctx = c.getContext('2d'), img = ctx.createImageData(S, S);
      for (let y = 0; y < S; y++) img.data.set(px.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), y * S * 4);
      ctx.putImageData(img, 0, 0);
      return c.toDataURL('image/png');
    } catch (e) {
      console.warn('Porträt fehlgeschlagen', e);
      return null;
    }
  }

  /** Pausenmenü → Aufträge */
  _showQuestLog(fromPause = true) {
    const Q = this.quests, row = (q) => `<div class="ql-row ${q.main ? 'main' : ''}">${q.icon} <b>${q.title}</b>${q.main ? ' <small>:xp: Hauptgeschichte</small>' : ''}${
      q.typ === 'auftragstafel' ? ' <small>:board: Tafel</small>' : q.typ === 'kopfgeld' ? ' <small>:target: Kopfgeld</small>' : ''}<br><small>${Q.progressText(q)}${
      Q.st(q.id) === 'active' && q.where?.hint ? ` · :pin: ${q.where.hint}` : ''}</small></div>`;
    const areaOf = (q) => q.area || q.where?.area || 'forest';
    const open = QUESTS.filter((q) => ['active', 'ready'].includes(Q.st(q.id)));
    const done = QUESTS.filter((q) => Q.st(q.id) === 'done' && !q.board);
    const givers = [...new Set(QUESTS.filter((q) => !q.board && Q.available(q) && (q.giver !== 'elder' || this.quest.talkedToElder)).map((q) => q.giver))];
    const S = this.settlement;
    let html = `<div class="ql-sub">:home: <b>Bewohner von Sonnental: ${S.rescuedCount()} / ${S.total} gerettet</b></div>`;
    // nach Gebiet gruppiert (Funkelwald, Glutsand-Weiten …)
    const ids = ['forest', ...GEBIETE.map((g) => g.id).filter((id) => id !== 'forest')];
    let any = false;
    for (const id of ids) {
      const list = open.filter((q) => areaOf(q) === id);
      const res = S.openIn(id);
      const caught = RESCUE_NPCS.filter((r) => r.herkunft === id && S.npc[r.id].found && !S.rescued(r.id));
      if (!list.length && !caught.length) continue;
      any = true;
      const g = gebietById(id);
      html += `<div class="ql-area">${g?.symbol || ':map:'} ${AREAS[id]?.name || g?.name || id}</div>` + list.map(row).join('');
      for (const r of caught) html += `<div class="ql-row">:quest_new: <b>${r.icon} ${r.name}</b> <small>ist gefangen – befreie sie/ihn!</small></div>`;
      if (res.unknown) html += `<div class="ql-row"><small>:quest_done: Hier ruft noch jemand um Hilfe …</small></div>`;
    }
    if (!any) html += '<div class="ql-row">Gerade keine Aufträge. Schau nach :quest: im Dorf und an der :board: Auftragstafel!</div>';
    if (givers.length) html += `<div class="ql-sub">:quest: Neue Aufträge bei: ${givers.map((g) => QUEST_GIVERS[g].name).join(', ')}</div>`;
    if (done.length) html += `<div class="ql-sub">:confirm: Erledigt: ${done.map((q) => q.title).join(' · ')}</div>`;
    this._showMenu({
      icon: ':quest:', title: 'Aufträge', text: `<div class="ql">${html}</div>`,
      onBack: () => (fromPause ? this._openPause(1) : this.menu.close()),
      closeOn: fromPause ? [] : ['questlog'],
      options: [{ label: ':back: Zurück', action: () => (fromPause ? this._openPause(1) : this.menu.close()) }],
    });
  }


  // =====================================================================
  //  Menüs im Dorf, Pause, Titel
  // =====================================================================

  _showMenu(opts) {
    this.state = 'menu';
    this.hud.root.classList.add('hidden-hud');
    this.hud.setPrompt(null);
    this.menu.onClose = this._closeMenu;
    this.menu.show(opts);
  }

  /** Menü ohne „zurück ins Spiel“ schließen (weil gleich ein anderes Menü kommt) */
  _leaveMenu() { this.menu.onClose = null; this.menu.close(); }

  _openShop(mode) {
    this.state = 'shop';
    this.hud.root.classList.add('hidden-hud');
    this.hud.setPrompt(null);
    if (mode === 'mountain') {
      this.shopScreen.open('smith', this.player, this._mountWares(),
        { title: ':scarf: Händler Gunnar', sub: 'Pelzware mit Wärme für die Berge – neue Ware nach jedem Besuch im Dorf!' });
      return;
    }
    if (mode === 'trader') {
      this.shopScreen.open('smith', this.player, this._postWares(),
        { title: ':basket: Händlerin Samira', sub: 'Seltene Ware aus der Wüste – neue Kisten nach jedem Besuch im Dorf!' });
      return;
    }
    this.shopScreen.open(mode, this.player, mode === 'smith' ? this.shopStock : this.stash);
    if (mode === 'stash') if (this.stashChest) this.stashChest.opened = true;
  }

  _talkTo(id) {
    if (id === 'board') { this.board.open(); return; }
    this._npcTalk(id);
    if (this._questTalk(id)) return;
    if (this.services.talk(id)) return;
    if (this.encounters.talk(id)) return;
    if (id === 'samira') { this._talkSamira(); return; }
    if (id === 'ruben') { this._talkRuben(); return; }
    if (id === 'hedda') { this._talkHedda(); return; }
    if (id === 'gunnar') { this._talkGunnar(); return; }
    if (id === 'paul') { this._say(':person:', 'Dorfkind Paul', '„Peng! Zack! Ich bin ein Ritter! … Na gut, ein kleiner Ritter. Aber bald ein großer!“'); return; }
    if (id === 'konrad') { this._say(':sk_shield:', 'Wache Konrad', '„Ich passe auf, dass nichts aus dem Funkelwald ins Dorf krabbelt. Pass du im Wald gut auf dich auf!“'); return; }
    if (id === 'smith') this._openShop('smith');
    else if (id === 'witch') this._openWitch();
    else if (id === 'elder') this._talkElder();
    else if (id === 'apprentice') this._say(':hammer:', 'Geselle Kurt', '„Ich übe hier draußen am Amboss! Meister Bruno ist drinnen in der Schmiede und verkauft Ausrüstung. Geh einfach durch die Tür!“');
    else if (id === 'host') this._showMenu({
      icon: ':mushroom:', title: 'Wirtin Greta',
      text: '„Willkommen im <b>Fröhlichen Pilz</b>! Setz dich, wärm dich am Kamin. Meine Gäste wissen viel über den Funkelwald – frag sie ruhig!“',
      options: [
        { label: ':jar: Einen Pilzkakao, bitte! <small>(+Leben)</small>', action: () => {
          const p = this.player; p.health = p.stats.maxHealth; this.effects.sparkleUp?.(p.position, 0xff7fae);
          this.audio.play('drink'); this.hud.toast('Mmmh! Du fühlst dich topfit :heart:'); this.menu.close(); } },
        { label: ':hint: Hast du einen Tipp?', action: () => { this._leaveMenu(); this._say(':mushroom:', 'Wirtin Greta', this._tip()); } },
        { label: ':talk: Tschüss!', action: () => this.menu.close() },
      ] });
    else {
      const n = this.interior?.npcs.find((q) => q.id === id);
      this._say(n?.icon || ':face:', n?.name || 'Gast', this._tip());
    }
  }

  /** Händlerin Samira am Handelsposten: Laden, Tipp */
  _talkSamira() {
    const tips = [
      'Kakteen bleiben stehen, wo sie sind – aber ihre Stacheln fliegen weit! Bleib in Bewegung.',
      'Geier stoßen von oben herab. Wenn ihr Schatten am Boden wächst: zur Seite!',
      'Schlangen verstecken sich im Sand. Siehst du den Sand zucken, ist eine in der Nähe.',
      'Bei Hitze hilft Frost – die Wüstentiere mögen Kälte gar nicht.',
    ];
    this._showMenu({
      icon: ':basket:', title: 'Händlerin Samira',
      text: '„Willkommen im <b>Staubkrug</b>! Hier draußen gibt es Dinge, die du in Sonnental nicht findest. Schau dich ruhig um!“',
      options: [
        { label: ':merchant: Waren ansehen', action: () => { this._leaveMenu(); this._openShop('trader'); } },
        { label: ':hint: Hast du einen Tipp?', action: () => { this._leaveMenu(); this._say(':basket:', 'Händlerin Samira', `„${tips[Math.floor(Math.random() * tips.length)]}“`); } },
        { label: ':talk: Bis später!', action: () => this.menu.close() },
      ] });
  }

  /** Kundschafter Ruben: erzählt, was in den Glutsand-Weiten los ist */
  _talkRuben() {
    const won = this.quest.sandBossDefeated;
    const text = won
      ? '„Seit Glutstachel zu Sand zerfallen ist, ziehen die Karawanen wieder. Und der Wind singt, statt zu heulen. Danke dir!“'
      : this.quests.st('gs_brief') === 'done'
        ? '„Der Weg nach Norden führt durchs Dünenmeer, dann durch die Geierschlucht bis zum Sonnentempel. Aktiviere unterwegs die Obelisken – dann kannst du zurückreisen, wenn es brenzlig wird.“'
        : '„Na, ein neues Gesicht! Ich bin Ruben, Kundschafter hier im Staubkrug. Weiter nördlich wird es gefährlich – sei vorsichtig.“';
    this._say(':person:', 'Kundschafter Ruben', text);
  }

  /** Kommandantin Hedda am Bergposten: Lage am Berg, Kopfgeld „Weißfang“ */
  _talkHedda() {
    const won = this.quest.frostBossDefeated;
    const text = won
      ? '„Seit Gletscherherz zerfallen ist, taut der Pass. Die ersten Händler sind schon unterwegs nach Sonnental. Du hast uns alle gerettet!“'
      : this.quests.st('fz_ruf') === 'done'
        ? '„Der Weg zum Gipfel führt über den Windigen Pass, den Gletscher und am Bergsee vorbei. Wärm dich an Feuern und Wegsteinen auf – und kauf bei Gunnar etwas Warmes!“'
        : '„Halt! Wer da? … Ach, ein Reisender. Ich bin Hedda, Kommandantin vom Bergposten. Oben am Gipfel geht etwas Unheimliches vor. Pass auf dich auf!“';
    this._showMenu({
      icon: ':sk_shield:', title: 'Kommandantin Hedda', text,
      options: [
        ...this.board.bountyOptions('hedda'),
        { label: ':talk: Bis später!', action: () => this.menu.close() },
      ] });
  }

  /** Händler Gunnar am Bergposten: Pelzware mit Wärme, heißer Kräutertee */
  _talkGunnar() {
    const T = COLD.tea, p = this.player;
    const tips = [
      'Pelz hält warm! Je mehr Teile mit Wärme du trägst, desto langsamer friert es dich im Sturm.',
      'Frostbären sind zäh, aber langsam. Wenn sie sich aufrichten, kommt ein Prankenhieb!',
      'Splitterlinge rollen sich zusammen und sausen auf dich zu. Ausweichen – dann sind sie kurz benommen.',
      'Feuer ist hier oben dein bester Freund. Gegen Frost sind die Biester alle gefeit.',
    ];
    this._showMenu({
      icon: ':scarf:', title: 'Händler Gunnar',
      text: '„Na, kalte Nase? Komm näher, am Kessel ist es warm! Felle, Mützen, Handschuhe – alles mit echter Bergwärme. Und mein Kräutertee weckt Tote … na ja, fast.“',
      options: [
        { label: ':merchant: Pelzware ansehen', action: () => { this._leaveMenu(); this._openShop('mountain'); } },
        { label: `:tea: Heißer Kräutertee <small>(${T.price} :coin: · ${Math.round(T.time / 60)} min weniger Kälte)</small>`, action: () => {
          if (p.inventory.gold < T.price) { this.hud.toast('Nicht genug Gold! :coin:'); this.audio.play('error'); return; }
          p.inventory.gold -= T.price;
          p.cold = 0; p.teaT = T.time;
          this.audio.play('drink');
          this.effects.sparkleUp?.(p.position, 0xffb070);
          this.hud.setPlayer(p);
          this.hud.toast(':tea: Mmmh, heiß! Dir wird warm bis in die Zehen.');
          this.menu.close();
        } },
        { label: ':hint: Hast du einen Tipp?', action: () => { this._leaveMenu(); this._say(':scarf:', 'Händler Gunnar', `„${tips[Math.floor(Math.random() * tips.length)]}“`); } },
        { label: ':talk: Bis später!', action: () => this.menu.close() },
      ] });
  }

  /** Ausweichen: Luftgeräusch, Staubwolke am Absprung (nach hinten weggeschleudert), Nachbilder */
  _dodgeFx(ev) {
    this.audio.play('dodge');
    const at = this.player.position, d = ev.dir;
    const col = this.interior ? 0xe8d2b0 : this.forest ? 0xd9c9a3 : 0xeadbb8;
    for (let i = 0; i < 10; i++) {
      const a = Math.atan2(-d.z, -d.x) + (Math.random() - 0.5) * 2.2, v = 1 + Math.random() * 1.4;
      this.dust.emit(at.x + Math.cos(a) * 0.25, at.y + 0.1, at.z + Math.sin(a) * 0.25,
        { vx: Math.cos(a) * v, vy: 0.4 + Math.random() * 0.4, vz: Math.sin(a) * v,
          drag: 3, life: 0.5 + Math.random() * 0.2, size: 0.35, grow: 1.2, color: col, alpha: 0.6 });
    }
    this._ghostN = 3; this._ghostT = 0.02;
  }

  /** Laufstaub hinter den Füßen */
  _updateDust(dt) {
    const p = this.player;
    if (!p || dt <= 0) return;
    const speed = p.position.distanceTo(this._dustLast) / dt;
    this._dustLast.copy(p.position);
    const col = this.interior ? 0xe8d2b0 : this.forest ? 0xd9c9a3 : 0xeadbb8;
    const at = p.position;
    // Nachbilder während des Ausweichschritts (insgesamt 3)
    if (this._ghostN > 0) {
      this._ghostT -= dt;
      if (this._ghostT <= 0) { this._ghostT = 0.065; this._ghostN--; this.afterimages.spawn(p.parts.custom?.object); }
    }
    this.afterimages.update(dt);
    if (this.state === 'play' && speed > 2 && speed < 30 && !p.fainted) {
      this._dustT -= dt * (p.isDodging ? 2.5 : 1);
      if (this._dustT <= 0) {
        this._dustT = 0.11;
        const side = (Math.random() - 0.5) * 0.3;
        this.dust.emit(at.x + side, at.y + 0.08, at.z + side, { vx: (Math.random() - 0.5) * 0.4, vy: 0.35, vz: (Math.random() - 0.5) * 0.4,
          drag: 2, life: 0.5, size: 0.3, grow: 1.2, color: col, alpha: 0.5 });
      }
    }
    this.dust.update(dt);
  }

  // =====================================================================
  //  Begehbare Häuser
  // =====================================================================

  /** Tür öffnen → abblenden → Innenraum aufbauen → aufblenden */
  _enterHouse(b) {
    if (this.state !== 'play') return;
    this.state = 'door';
    this.hud.setPrompt(null);
    this.audio.play('door');
    const kind = b.def.interior || b.def.model.replace('house_', '');
    this.doorInfo = { b, t: 0, enter: true, ready: false, built: false };
    Interior.prepare(kind).then(() => { this.doorInfo.ready = true; }, () => { this.doorInfo.ready = true; });
  }

  _exitHouse() {
    if (this.state !== 'play' || !this.interior) return;
    this.state = 'door';
    this.hud.setPrompt(null);
    this.audio.play('door');
    this.doorInfo = { b: this.interior.building, t: 0, enter: false, ready: true, built: false };
  }

  /** Türflügel eines Hauses drehen (0 = zu, 1 = offen) */
  _swingDoor(b, k) {
    const e = k * k * (3 - 2 * k);
    for (const d of b.marks.door || []) { d.userData.y0 ??= d.rotation.y; d.rotation.y = d.userData.y0 - 1.6 * e; }
    for (const d of b.marks.door_r || []) { d.userData.y0 ??= d.rotation.y; d.rotation.y = d.userData.y0 + 1.6 * e; }
  }

  _tickDoor(dt) {
    const di = this.doorInfo;
    di.t += dt;
    const open = 0.35, fade = 0.35;
    if (di.enter) {
      this._swingDoor(di.b, Math.min(1, di.t / open));
      // Spieler geht ein Stück auf die Tür zu
      const door = di.b.marks.door?.[0] || di.b.marks.door_spot?.[0];
      if (door && di.t < open + fade) {
        const to = door.getWorldPosition(new THREE.Vector3());
        this.player.position.lerp(new THREE.Vector3(to.x, 0, to.z), Math.min(1, dt * 1.6));
      }
    }
    const tDark = (di.enter ? open : 0) + fade;
    if (!di.built && di.t >= tDark && di.ready) {
      di.built = true;
      if (di.enter) this._openInterior(di.b); else this._leaveInterior();
      di.tBuilt = di.t;
    }
    if (!di.built) this.hud.setFade(Math.min(1, (di.t - (di.enter ? open : 0)) / fade));
    else {
      const k = (di.t - di.tBuilt) / fade;
      this.hud.setFade(Math.max(0, 1 - k));
      if (!di.enter) this._swingDoor(di.b, Math.max(0, 1 - k));
      if (k >= 1) { this.hud.setFade(0); this.state = 'play'; if (!di.enter) this._swingDoor(di.b, 0); }
    }
    this.rig.update(dt, this.player.position);
  }

  _openInterior(b) {
    const interior = new Interior(this.scene, this, b);
    this.villageWorld = this.world;
    this.villageWorld.root.visible = false;
    if (this.villageWorld.atmosphere) clearAtmosphere();   // Dorf-Lichtstimmung gilt drinnen nicht
    this.world = interior;
    this.interior = interior;
    this.enemies.world = interior;
    this.villageInteractables = this.interactables;
    this.interactables = [];
    for (const n of interior.npcs) {
      this.interactables.push({ pos: n.position, range: 2.4, label: `Sprechen: ${n.name}`, npc: n,
        action: () => (n.talk === 'guest' ? this._say(n.icon, n.name, this._tip()) : this._talkTo(n.talk)) });
    }
    const exit = interior.exit;
    this.interactables.push({ pos: exit, range: 1.1, label: 'Hinausgehen', exit: true, action: () => this._exitHouse() });
    // Lagertruhe im Lagerhaus, versteckte Schatztruhe in einem Wohnhaus, Gegner und Truhe in einem Gebiets-Haus
    const cs = interior.chestSpot;
    if (interior.house) this._fillHouse(interior);
    else if (cs && interior.kind === 'barn') {
      const stash = new Chest(interior.root, 'silver', 0, 0);
      stash.position.copy(cs.pos); stash.mesh.position.copy(interior.root.worldToLocal(cs.pos.clone()));
      stash.mesh.rotation.y = cs.yaw;
      if (stash.glow) stash.glow.visible = false; // Lagertruhe leuchtet nicht wie eine Schatztruhe
      interior.obstacles.push({ x: cs.pos.x, z: cs.pos.z, r: 0.6 });
      this.stashChest = stash;
      this.interactables.push({ pos: stash.position, range: 2.2, label: 'Öffnen: Lagertruhe :chest:', action: () => this._openShop('stash') });
    } else if (cs && !this.quest.hiddenChest) {
      const chest = new Chest(interior.root, 'gold', 0, 0);
      chest.position.copy(cs.pos); chest.mesh.position.copy(interior.root.worldToLocal(cs.pos.clone()));
      chest.mesh.rotation.y = cs.yaw;
      chest.level = this.player.level;
      interior.obstacles.push({ x: cs.pos.x, z: cs.pos.z, r: 0.6 });
      this.loot.chests = [chest];
      this.hiddenChest = chest;
    }
    // Spieler steht direkt hinter der Tür, Blick ins Haus
    const p = this.player;
    p.position.set(exit.x, 0, exit.z - 1.9);
    p.facing = Math.PI;
    if (p.mesh) p.mesh.rotation.y = Math.PI;
    this.rig.zoomTarget = 0.62; this.rig.zoom = 0.62;
    this.rig.snapTo(p.position);
    this.music.setBirds(null);
    this.hud.setArea(`:home: ${b.def.name}`);
    this._refreshLabels();
  }

  /**
   * Haus in einem Gebiet: Gegner draußen und Truhen/Beute draußen beiseitelegen, drinnen die Bewohner
   * (Gegner der Gegend) auf ihre Plätze und hinten die Truhe stellen (src/data/areaHouses.js).
   */
  _fillHouse(interior) {
    const h = interior.house;
    this._outside = { enemies: this.enemies.stash(), chests: this.loot.chests, drops: this.loot.drops, focus: this.loot.focus };
    this.loot.chests = []; this.loot.drops = []; this.loot.focus = null;
    const zone = houseZone(h);
    if (!houseCleared(this.quest, h.id)) {
      this.enemies.spawnAtSpots(interior, interior.foeSpots.slice(0, h.foes), zone,
        { elite: h.elite, strong: HOUSE_RULES.strong, campId: `house:${h.id}` });
    }
    const cs = interior.chestSpot;
    if (cs) {
      const chest = new Chest(interior.root, h.chest, 0, 0);
      chest.position.copy(cs.pos); chest.mesh.position.copy(interior.root.worldToLocal(cs.pos.clone()));
      chest.mesh.rotation.y = cs.yaw;
      chest.id = `house_${h.id}`;
      chest.level = Math.min(zone.cap ?? 99, zone.level[1] + (h.chest === 'gold' ? 1 : 0));
      chest.where = h.name;
      if ((this.quest.openedChests || []).includes(chest.id)) { chest.opened = true; chest.openTime = 0.999; }
      interior.obstacles.push({ x: cs.pos.x, z: cs.pos.z, r: 0.6, chest });
      this.loot.chests = [chest];
    }
  }

  /** Innenraum abbauen (ohne Überblendung, z. B. beim Reisen) */
  _closeInterior() {
    const it = this.interior;
    if (!it) return;
    // Liegengebliebene Beute aus der Schatztruhe einsammeln (im Gebiets-Haus auch Gold der Gegner)
    for (const d of [...this.loot.drops]) {
      if (d.kind === 'item' && this.player.inventory.add(d.item)) this.loot._remove(d);
      else if (it.house && d.kind === 'gold') { this.player.inventory.gold += d.amount || 0; this.loot._remove(d); }
    }
    this.loot.clear();
    if (it.house && this._outside) {   // Gegner, Truhen und Beute draußen zurückholen
      const o = this._outside;
      this.enemies.restore(o.enemies);
      this.loot.chests = o.chests; this.loot.drops = o.drops; this.loot.focus = null;
      this._outside = null;
    }
    this.hiddenChest = null;
    this.stashChest = null;
    it.dispose();
    this.interior = null;
    this.world = this.villageWorld;
    this.villageWorld = null;
    this.world.root.visible = true;
    this.world.atmosphere?.apply(true);
    this.enemies.world = this.world;
    this.interactables = this.villageInteractables || [];
    this.villageInteractables = null;
    this._refreshLabels();
  }

  _leaveInterior() {
    const b = this.interior.building;
    this._closeInterior();
    const spot = b.marks.door_spot?.[0];
    const p = this.player;
    if (spot) {
      const sp = spot.getWorldPosition(new THREE.Vector3());
      const door = (b.marks.door?.[0] || spot).getWorldPosition(new THREE.Vector3());
      const out = new THREE.Vector3(sp.x - door.x, 0, sp.z - door.z).normalize();
      p.position.set(sp.x + out.x * 0.6, 0, sp.z + out.z * 0.6);
      p.facing = Math.atan2(out.x, out.z);
      if (p.mesh) p.mesh.rotation.y = p.facing;
    }
    this.rig.zoomTarget = 1; this.rig.zoom = 1;
    this.rig.snapTo(p.position);
    const A = AREAS[this.world.areaId] || AREAS.village;
    this.music.setBirds(A.music || this.world.areaId);
    this.hud.setArea(A.name);
    this.zone = null;                                          // Zonenanzeige ohne Banner neu setzen
    const mod = loadedArea(this.world.areaId); if (mod) mod.zone = null;
    this._save(false);
  }

  /** Im Haus: Truhe merken, durch die Tür hinauslaufen */
  _updateInterior() {
    const it = this.interior;
    if (this.hiddenChest?.opened && !this.quest.hiddenChest) {
      this.quest.hiddenChest = true;
      this.hud.toast('Eine versteckte Schatztruhe! :skillpoint:');
    }
    if (this.state === 'play' && this.player.position.z > it.exit.z + 0.4) this._exitHouse();
  }

  _tip() { return TAVERN_TIPS[Math.floor(Math.random() * TAVERN_TIPS.length)]; }

  /** Einfache Sprechblase mit „Tschüss“ */
  _say(icon, title, text) {
    this._showMenu({ icon, title, text, options: [{ label: ':talk: Tschüss!', action: () => this.menu.close() }] });
  }

  /** Kräuterhexe Mathilda: Tränke und Vergessenstrank (Skilltree zurücksetzen) */
  _openWitch(focus = 0) {
    const p = this.player, inv = p.inventory, h = this.hud;
    const buyPotion = (kind) => {
      const cost = SHOP.potionPrice[kind];
      if (p.potions[kind] >= INVENTORY.maxPotions) { h.toast('Mehr passen nicht in deine Tasche!'); this.audio.play('error'); }
      else if (inv.gold < cost) { h.toast('Nicht genug Gold! :coin:'); this.audio.play('error'); }
      else { inv.gold -= cost; p.potions[kind]++; this.audio.play('coin'); }
      this._openWitch(kind === 'health' ? 0 : 1);
    };
    this._showMenu({
      icon: ':potion_life:', title: 'Kräuterhexe Mathilda', focus,
      text: `„Hihi! Frische Tränke aus meinem Kessel, mein Schatz!“<br>
        <small>Du hast :coin: <b>${inv.gold}</b> · :heart: ${p.potions.health}/${INVENTORY.maxPotions} · :mana: ${p.potions.mana}/${INVENTORY.maxPotions}</small>`,
      options: [
        { label: ':potion_life: Lebenstrank', note: `${SHOP.potionPrice.health} :coin:`, action: () => buyPotion('health') },
        { label: ':potion_mana: Manatrank', note: `${SHOP.potionPrice.mana} :coin:`, action: () => buyPotion('mana') },
        { label: ':talk: Tschüss!', action: () => this.menu.close() },
      ],
    });
  }

  _confirmRespec(cost, back = () => this._talkElder()) {
    const p = this.player;
    this._showMenu({
      icon: ':portal:', title: 'Vergessenstrank',
      text: `„Trink diesen Vergessens-Tee, dann kannst du alle Punkte im Fertigkeitsbaum neu verteilen.“<br>Das kostet <b>${cost} :coin:</b>. Sicher?`,
      focus: 1,
      onBack: back,
      options: [
        { label: ':confirm: Ja, trinken!', action: () => {
          if (p.inventory.gold < cost) { this.hud.toast('Nicht genug Gold! :coin:'); this.audio.play('error'); back(); return; }
          p.inventory.gold -= cost;
          const n = p.resetTree();
          this._equipmentChanged();
          this.effects.levelUp(p.position);
          this.audio.play('levelUp');
          this._leaveMenu();
          this._openMenu('skills');
          this.hud.toast(`${n} Skillpunkte zurück! :sparkle:`);
        } },
        { label: ':back: Lieber nicht', action: back },
      ],
    });
  }

  /** Oma Linde: Einführung (mehrere Seiten) und die große Aufgabe */
  _talkElder() {
    if (!this.quest.talkedToElder) { this._tutorial(0); return; }
    if (this.quest.bossDefeated && !this.quest.rewardClaimed) { this._elderReward(); return; }
    const spent = this.player.allocated.size - 1;
    const respec = spent * TREE_RULES.resetGoldPerPoint;
    this._showMenu({
      icon: ':person:', title: 'Oma Linde',
      text: this.quest.sandBossDefeated
        ? '„Kribbelbein und jetzt auch noch der Sandtyrann! Ruben hat mir geschrieben – das ganze Dorf ist stolz auf dich!“'
        : this.quest.bossDefeated
        ? '„Du hast Königin Kribbelbein besiegt! Das ganze Dorf ist stolz auf dich! Jetzt brauchen sie dich in den Glutsand-Weiten – die Weltkarte am Dorfplatz bringt dich hin.“'
        : '„Schön, dich zu sehen! Königin Kribbelbein wartet am Ende des Funkelwalds. Werde stärker und sammle gute Ausrüstung!“',
      options: [
        { label: ':book: Erklär mir alles nochmal', action: () => this._tutorial(0) },
        { label: ':tea: Fertigkeitsbaum zurücksetzen', note: spent ? `${respec} :coin:` : '—',
          disabled: spent === 0, action: () => this._confirmRespec(respec) },
        { label: ':talk: Bis bald!', action: () => this.menu.close() },
      ],
    });
  }

  _tutorial(page) {
    const h = this.hud, b = (a) => h.btn(a);
    const pages = [
      [':person:', 'Willkommen!', `„Hallo ${this.player.name}! Ich bin Oma Linde. Willkommen in Sonnental, dem friedlichsten Dorf in ganz ${BRAND.realm} … zumindest bisher. Schön, dass du da bist! Lass mich dir zeigen, wie alles funktioniert.“`],
      [':sk_dodge:', 'Laufen & Kämpfen', `${b('move')} Laufen<br>${b('attack')} Angreifen – du zielst automatisch auf das nächste Monster!<br>${b('dodge')} Ausweichen – ein schneller Schritt aus der Gefahr (2 Ladungen)!`],
      [':sparkle:', 'Fähigkeiten', `${b('skill1')} ${b('skill2')} ${b('skill3')} Fähigkeiten (kosten Mana :mana:)<br>Bei jedem Level bekommst du einen Skillpunkt.<br>${b('inventory')} öffnet Rucksack & Skilltree.`],
      [':potion_life:', 'Tränke', `${b('potionHealth')} Lebenstrank :heart: · ${b('potionMana')} Manatrank :mana:<br>Neue Tränke verkauft Kräuterhexe Mathilda :potion_life:.`],
      [':el_frost:', 'Beute', `Gold sammelst du einfach ein. Gegenstände hebst du mit ${b('interact')} auf.<br>Farben: <span class="r-common">weiß</span> · <span class="r-magic">blau</span> · <span class="r-rare">gelb</span> · <span class="r-legendary">orange (legendär!)</span><br>Schmied Bruno :hammer: in der Schmiede kauft und verkauft Ausrüstung. Die Lagertruhe :crate: im Lagerhaus hebt Sachen auf. Häuser betrittst du einfach an der Tür.`],
      [':map:', 'Reisen', `An der <b>Reisestation</b> :map: auf dem Dorfplatz öffnest du die Weltkarte und reist in andere Gebiete – oder du nimmst das große Portal in den Funkelwald.<br>${b('townPortal')} öffnet jederzeit ein Portal zurück ins Dorf.<br>${b('pause')} Pausenmenü – dort kannst du auch speichern. Im Dorf wird automatisch gespeichert.`],
      [':spider:', 'Deine Aufgabe', '„Am Ende des Funkelwalds hat sich <b>Königin Kribbelbein</b> eingenistet und erschreckt alle Tiere. Bitte hilf uns und vertreibe sie! Aber werde erst stark genug.“'],
    ];
    const [icon, title, text] = pages[page];
    const last = page === pages.length - 1;
    this._showMenu({
      icon, title: `${title} <small style="opacity:.6;font-size:18px">(${page + 1}/${pages.length})</small>`, text,
      onBack: () => (page > 0 ? this._tutorial(page - 1) : this.menu.close()),
      options: [
        last ? { label: ':swords: Ich mache mich auf den Weg!', action: () => {
          const first = !this.quest.talkedToElder;
          this.quest.talkedToElder = true;
          this.menu.close();
          this._refreshLabels();
          if (first) this._questTalk('elder');   // gleich den ersten Auftrag anbieten
        } } : { label: 'Weiter :arr_right:', action: () => this._tutorial(page + 1) },
        ...(page > 0 ? [{ label: ':arr_left: Zurück', action: () => this._tutorial(page - 1) }] : []),
      ],
    });
  }

  /** Start / Esc: Pausenmenü */
  _openPause(focus = 0) {
    const inVillage = this.world.areaId === 'village';
    this._showMenu({
      icon: ':pause:', title: 'Pause', focus, closeOn: ['pause'],
      options: [
        { label: ':arr_right: Weiterspielen', action: () => this.menu.close() },
        { label: ':quest: Aufträge', action: () => this._showQuestLog() },
        { label: ':backpack: Rucksack', action: () => { this._leaveMenu(); this._openMenu('inventory'); } },
        { label: ':skillpoint: Skilltree', action: () => { this._leaveMenu(); this._openMenu('skills'); } },
        { label: ':map: Weltkarte', note: 'ansehen', action: () => { this._leaveMenu(); this._openWorldMap(false, () => this._openPause(4)); } },
        { label: ':save: Speichern', action: () => { this._save(true); this._openPause(5); } },
        { label: ':portal: Portal ins Dorf', disabled: inVillage, note: inVillage ? '' : this.hud.btn('townPortal'),
          action: () => { this.menu.close(); this._openTownPortal(); } },
        { label: ':settings: Optionen', note: DIFFICULTY[Settings.get('difficulty')].name, action: () => this._showOptions() },
        { label: ':gamepad: Steuerung', action: () => this._showControls() },
        { label: ':home: Hauptmenü', note: 'speichert', action: () => { this._save(false); location.reload(); } },
        // PC-Version: Programm schließen (speichert vorher)
        ...(DESKTOP ? [{ label: ':back: Spiel beenden', note: 'speichert', action: () => { this._save(false); window.kaladronienDesktop.quit(); } }] : []),
      ],
    });
  }

  /**
   * Optionen: Musik, Geräusche, Vibration, Schwierigkeit. Mit A/Enter wird der Wert
   * weitergeschaltet (Lautstärke in 20-%-Schritten). Gespeichert wird sofort.
   */
  _showOptions(focus = 0) {
    const S = Settings, bars = (v) => ':dot_full:'.repeat(Math.round(v * 5)) + ':dot_empty:'.repeat(5 - Math.round(v * 5));
    const stepVol = (k) => { const v = Math.round(S.get(k) * 5); S.set(k, ((v + 1) % 6) / 5); this.audio.applyVolumes(); };
    const diff = DIFFICULTY[S.get('difficulty')];
    this._showMenu({
      icon: ':settings:', title: 'Optionen', focus,
      text: `<small>${diff.note}</small>`,
      onBack: () => this._openPause(7),
      options: [
        { label: ':sound: Musik', note: bars(S.get('music')), action: () => { stepVol('music'); this._showOptions(0); } },
        { label: ':sound: Geräusche', note: bars(S.get('sfx')), action: () => { stepVol('sfx'); this.audio.play('coin'); this._showOptions(1); } },
        { label: ':mobile: Vibration', note: S.get('rumble') ? 'an' : 'aus', action: () => {
          S.set('rumble', !S.get('rumble')); this.input.rumble(0.6, 200); this._showOptions(2); } },
        { label: ':camera: Kamerawackeln', note: SHAKE_LEVELS[S.get('shake') ?? 2].name, action: () => {
          S.set('shake', ((S.get('shake') ?? 2) + 1) % SHAKE_LEVELS.length); this._showOptions(3); } },
        // Effektstärke (src/data/vfx.js → FX_LEVELS) und Schadenszahlen
        { label: ':sparkle: Effekte', note: FX_LEVELS[S.get('fx') ?? 1].name, action: () => {
          S.set('fx', ((S.get('fx') ?? 1) + 1) % FX_LEVELS.length); this._showOptions(4); } },
        { label: ':keyboard: Schadenszahlen', note: S.get('numbers') === false ? 'aus' : 'an', action: () => {
          S.set('numbers', S.get('numbers') === false); this._showOptions(5); } },
        // Reihenfolge: Automatisch → Sehr niedrig → … → Ultra → Automatisch
        { label: ':graphics: Grafik', note: S.get('autoGraphics') ? `:settings: Auto: ${Quality.g.name}` : Quality.g.name, action: () => {
          if (S.get('autoGraphics')) { S.set('autoGraphics', false); this._setGraphics(GRAPHICS_ORDER[0]); }
          else {
            const i = GRAPHICS_ORDER.indexOf(Quality.id);
            if (i + 1 < GRAPHICS_ORDER.length) this._setGraphics(GRAPHICS_ORDER[i + 1]);
            else { S.set('autoGraphics', true); this._setGraphics(Quality.guess()); this._startBenchmark(); }
          }
          if (!S.get('autoGraphics')) this.bench = null;   // selbst gewählt: nicht mehr automatisch ändern
          this._showOptions(6); } },
        { label: ':battery: Akku sparen', note: S.get('batterySaver') ? 'an (30 FPS)' : 'aus', action: () => {
          S.set('batterySaver', !S.get('batterySaver')); this._showOptions(7); } },
        { label: ':target: Schwierigkeit', note: diff.name, action: () => {
          const i = DIFFICULTY_ORDER.indexOf(S.get('difficulty'));
          S.set('difficulty', DIFFICULTY_ORDER[(i + 1) % DIFFICULTY_ORDER.length]);
          this._showOptions(8); } },
        { label: ':touch_stick: Steuerung mit', note: this._inputModeName(), action: () => {
          this._cycleInputMode(); this._showOptions(9); } },
        { label: ':mobile: Touch-Tasten anpassen', note: 'verschieben, Größe, Linkshänder', action: () => this._editTouch() },
        { label: ':keyboard: Schrift & Anzeige', note: this._uiScaleName(), action: () => {
          const steps = UI_SCALE.steps, cur = S.get('uiScale');
          S.set('uiScale', steps[(steps.indexOf(cur) + 1) % steps.length]);
          UiScale.apply(); this._showOptions(11); } },
        { label: ':graphics: Vollbild', note: Mobile.isFullscreen ? 'an' : 'aus', disabled: !DESKTOP && !document.fullscreenEnabled, action: () => {
          Mobile.toggleFullscreen(); setTimeout(() => this.state === 'menu' && this._showOptions(12), 300); } },
        { label: ':back: Zurück', action: () => this._openPause(7) },
      ],
    });
  }

  /** „Auto (75 %)“ bzw. „90 %“ – Größe von HUD und Menüs */
  _uiScaleName() {
    const v = Settings.get('uiScale');
    return v === 'auto' || typeof v !== 'number' ? `Auto (${Math.round(UiScale.auto() * 100)} %)` : `${Math.round(v * 100)} %`;
  }

  /** Wache Gegner in der Nähe? (für die Kampf-Spur der Musik) */
  _enemiesNearby() {
    const p = this.player.position, r2 = MUSIC.combatRange ** 2;
    return this.enemies.enemies.some((e) => !e.dead && !e.asleep && e.state !== 'idle'
      && (e.position.x - p.x) ** 2 + (e.position.z - p.z) ** 2 < r2);
  }

  /** Render-Debug nachladen (nur Debug-Modus) */
  async loadRenderDebug() {
    if (!this.renderDebug) this.renderDebug = new (await import('../debug/RenderDebug.js')).RenderDebug(this);
    return this.renderDebug;
  }

  /**
   * Leistung beobachten (jedes Bild):
   *   1. Leistungstest beim ersten Start (oder „Grafik: Automatisch“) → passende Stufe wählen
   *   2. dynamische Auflösung: unter der Ziel-Bildrate wird die Renderauflösung schrittweise gesenkt
   *   3. reicht das nicht und „automatisch“ ist an: eine Grafikstufe tiefer
   * Im Debug-Modus (?debug oder F3) zeigt das HUD FPS, Draw Calls, Abschnitte, Bäume und Lichter.
   */
  /** Runde Schatten unter Figuren (nur Stufen ohne echte Schatten, src/systems/BlobShadows.js) */
  _updateBlobShadows() {
    const blobs = (this.blobShadows ||= new BlobShadows(this.scene));
    if (Quality.g.shadows !== 0 || !this.player) { blobs.update([], null); return; }
    const pp = this.player.position, R2 = BLOB_SHADOWS.range ** 2, list = [{ x: pp.x, z: pp.z, r: this.player.radius }];
    const near = (p) => (p.x - pp.x) ** 2 + (p.z - pp.z) ** 2 < R2;
    for (const e of this.enemies?.enemies || []) if (!e.dead && e.mesh?.visible !== false && near(e.position)) list.push({ x: e.position.x, z: e.position.z, r: e.radius });
    const people = this.interior ? this.interior.npcs : this.village ? this.village.npcs : this.areaNpcs;
    for (const n of people || []) if (n.position && n.visible !== false && near(n.position)) list.push({ x: n.position.x, z: n.position.z, r: 0.42 });
    for (const p of this.villageLife?.country?.people || []) if (p.parts.group.visible && p.parts.group.parent && near(p.pos)) list.push({ x: p.pos.x, z: p.pos.z, r: 0.42 });
    const h = this.interior ? () => this.player.position.y : (x, z) => this.world.standHeight(x, z);
    blobs.update(list, h);
  }

  _watchPerformance() {
    const now = performance.now(), real = (now - (this.perf.last || now)) / 1000;
    this.perf.last = now;
    const pf = this.perf;
    pf.fpsT = (pf.fpsT || 0) + real; pf.fpsN = (pf.fpsN || 0) + 1;
    pf.worstNow = Math.max(pf.worstNow || 0, real);
    if (pf.fpsT >= 1) { pf.fps = pf.fpsN / pf.fpsT; pf.worst = pf.worstNow; pf.fpsT = 0; pf.fpsN = 0; pf.worstNow = 0; }
    if (this.debug) {
      const ri = this.renderer.info.render, ws = this.world.detailStats?.() || {};
      const lights = this.lightBudget.list.filter((l) => l.visible).length;
      this.hud.setDebug(`${Math.round(pf.fps || 0)} FPS (längstes Bild ${Math.round((pf.worst || 0) * 1000)} ms) · ${ri.calls} Draw Calls · ${(ri.triangles / 1000).toFixed(0)}k Dreiecke · `
        + `${GRAPHICS[this.postfx.level].name} · ${Math.round(this.postfx.scale * 100)} % Auflösung · `
        + `Abschnitte ${ws.chunks ?? '–'} · Stücke ${ws.pieces || '–'} · Bäume ${ws.full ?? 0} echt / ${ws.far ?? 0} Tafel · Lichter ${lights}/${this.lightBudget.list.length}`
        + (Settings.get('autoGraphics') ? ' · Auto' : ' · Auto aus')
        + (this.bench ? ' · Leistungstest läuft' : ''));
    } else this.hud.setDebug(null);
    if (this.state !== 'play' || real <= 0) return;
    // Leistungstest zählt auch sehr langsame Bilder (sonst endet er auf schwachen Geräten nie)
    if (this.bench) { this._benchmarkStep(Math.min(real, 3)); return; }
    if (real > 0.5) return;   // Ausreißer (Tab-Wechsel, Laden) nicht werten
    const A = AUTO_GRAPHICS;
    if (pf.cool > 0) { pf.cool -= real; return; }   // gerade umgeschaltet: Shader bauen, nicht werten
    const target = Settings.get('batterySaver') ? A.battery : A.target;
    // 1. Dynamische Auflösung: alle 2 s prüfen; deutlich unter dem Ziel gröber, am Ziel wieder feiner
    pf.win = (pf.win || 0) + real; pf.frames = (pf.frames || 0) + 1;
    if (pf.win >= 2) {
      const fps = pf.frames / pf.win;
      pf.avg = fps;
      pf.win = 0; pf.frames = 0;
      const sc = this.postfx.scale;
      if (fps < target - 5 && sc > A.minScale) this.postfx.setScale(sc - 0.1);
      else if (fps > target - 1 && sc < 1) pf.good = (pf.good || 0) + 1;
      else pf.good = 0;
      if (pf.good >= 3) { pf.good = 0; this.postfx.setScale(sc + 0.1); }
    }
    // 2. Zu langsam: Grafikstufe senken. Deutlich zu langsam (unter dropFps) sofort nach dropSeconds,
    //    sonst erst wenn die Auflösung schon ganz unten ist (nach `seconds`).
    const minFps = Math.min(A.fps, target - 8);
    pf.slow = 1 / real < minFps ? (pf.slow || 0) + real : Math.max(0, (pf.slow || 0) - real * 0.5);
    const i = GRAPHICS_ORDER.indexOf(this.postfx.level);
    if (i <= 0) { pf.slow = 0; return; }
    const severe = (pf.avg ?? 60) < Math.min(A.dropFps, target - 12);
    const atMin = this.postfx.scale <= A.minScale + 0.01;
    if (!Settings.get('autoGraphics')) {
      // selbst gewählte Stufe: nicht umstellen, aber einmal darauf hinweisen
      if (!pf.hinted && severe && pf.slow > A.hintSeconds) {
        pf.hinted = true;
        this.hud.toast(':graphics: Das Spiel ruckelt – in den Optionen unter „Grafik“ eine niedrigere Stufe oder „Auto“ wählen');
      }
      return;
    }
    if ((severe && pf.slow > A.dropSeconds) || (atMin && pf.slow > A.seconds)) {
      pf.slow = 0; pf.avg = undefined; pf.win = 0; pf.frames = 0; pf.cool = A.cooldown;
      this._setGraphics(GRAPHICS_ORDER[i - 1]);
      this.postfx.setScale(1);   // neue Stufe in voller Auflösung (weniger Effekte statt unscharfem Bild)
      this.hud.toast(`Grafik auf ${GRAPHICS[GRAPHICS_ORDER[i - 1]].name} gestellt, damit es flüssig läuft`);
    }
  }

  /** Leistungstest (neu) starten: misst im Spiel und passt die Stufe an */
  _startBenchmark() {
    this.bench = { t: 0, frames: 0, round: 0, dir: 0 };
  }

  /**
   * Ein Schritt des Leistungstests: nach `warmup` Sekunden `measure` Sekunden lang Bilder zählen.
   * Schnell genug → eine Stufe höher (höchstens bis maxAuto), zu langsam → eine tiefer; höchstens `rounds` Wechsel,
   * und nie erst runter und dann wieder hoch (kein Hin und Her).
   */
  _benchmarkStep(real) {
    const B = BENCHMARK, b = this.bench;
    b.t += real;
    if (b.t < B.warmup) return;
    b.frames++;
    if (b.t < B.warmup + B.measure) return;
    const fps = b.frames / (b.t - B.warmup);
    const target = Settings.get('batterySaver') ? AUTO_GRAPHICS.battery : AUTO_GRAPHICS.target;
    const up = Math.min(B.up, target - 2), down = Math.min(B.down, target * 0.57);
    const i = GRAPHICS_ORDER.indexOf(this.postfx.level), max = GRAPHICS_ORDER.indexOf(B.maxAuto);
    let next = i;
    if (fps >= up && i < max && b.dir >= 0) next = i + 1;
    else if (fps < down && i > 0 && b.dir <= 0) next = i - 1;
    if (this.debug) console.info(`Leistungstest: ${GRAPHICS_ORDER[i]} → ${Math.round(fps)} FPS`);
    if (next !== i && b.round < B.rounds) {
      b.dir = next > i ? 1 : -1; b.round++;
      b.t = 0; b.frames = 0;
      this._setGraphics(GRAPHICS_ORDER[next], false);
      return;
    }
    // fertig: Stufe merken
    this.bench = null;
    this._setGraphics(GRAPHICS_ORDER[i]);
    this.hud.toast(`:graphics: Grafik automatisch eingestellt: ${GRAPHICS[GRAPHICS_ORDER[i]].name} (änderbar in den Optionen)`);
  }

  /**
   * Grafikstufe wechseln – sofort, ohne Neuladen: Nachbearbeitung, Auflösung, Schatten, Grasdichte, Sichtweite,
   * Lichter, Partikel. (Mehr Gras als beim Bauen des Gebiets gibt es erst nach dem nächsten Gebietswechsel.)
   * @param save  false = nur ausprobieren (Leistungstest), nicht speichern
   */
  _setGraphics(level, save = true) {
    const prevSoft = GRAPHICS[this.postfx.level]?.softShadows;
    if (save) Settings.set('graphics', level);
    else Settings.values.graphics = level;   // Leistungstest: nur ausprobieren, noch nicht speichern
    this.postfx.setLevel(level);
    this.world.applyQuality?.();
    if (this.interior && this.interior !== this.world) this.interior.applyQuality?.();
    this.lightBudget.refresh();
    // Schattenart (weich/hart) steckt in den Shadern: Materialien neu bauen lassen
    if (prevSoft !== GRAPHICS[level].softShadows) this.scene.traverse((o) => {
      if (!o.material) return;
      (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.needsUpdate = true; });
    });
  }

  /** Passendes Geräusch zu Angriff/Fähigkeit */
  _skillSound(def) {
    // Nahkampf-Combos, Wirbel und Stampfen: Wusch kommt schon zum Schlagbeginn (src/systems/AttackFx.js)
    if (def.anim === 'whirlHit' || def.anim === 'stompHit' || def.anim === 'bash' || (def.combo && def.type === 'melee')) return;
    if (/^(Attack_Bow|Combo_Bow|Bow_)/.test(def.clip || '') || def.type === 'leapShot') { this.audio.play('bowRelease'); return; }
    if (def.fx === 'whipR' || def.fx === 'whipL') { this.audio.play('whoosh'); return; }
    if (def.fx === 'thorns' || def.fx === 'frostNova') { this.audio.play('natureRise'); this.audio.play('wumms'); return; }
    const byAnim = { swing: 'swing', spin: 'spin', cast: 'cast', shoot: 'shoot', dash: 'dodge' };
    const name = def.type === 'buff' || def.type === 'summon' ? 'buff' : byAnim[def.anim] || 'cast';
    this.audio.play(name);
  }

  _showControls() {
    const b = (a) => this.hud.btn(a);
    const rows = [
      [b('move'), 'Laufen'], [b('attack'), 'Angreifen'],
      [`${b('skill1')} ${b('skill2')} ${b('skill3')}`, 'Fähigkeiten'], [b('dodge'), 'Ausweichen'],
      [b('potionHealth'), 'Lebenstrank'], [b('potionMana'), 'Manatrank'],
      [b('interact'), 'Aufheben / Sprechen'], [b('townPortal'), 'Portal ins Dorf'], [b('map'), 'Karte'],
      [b('inventory'), 'Rucksack & Skilltree'], [b('pause'), 'Pause'],
    ];
    this._showMenu({
      icon: ':gamepad:', title: 'Steuerung', variant: 'wide',
      text: `<div class="ctrl-grid">${rows.map(([k, t]) => `<div>${k}</div><div>${t}</div>`).join('')}</div>
        <small>Gezielt wird automatisch. Der rechte Stick hat keine Funktion.</small>`,
      onBack: () => this._openPause(7),
      options: [{ label: ':back: Zurück', action: () => this._openPause(7) }],
    });
  }

  _showTitle(instant = false) {
    this.state = 'title';
    this.music.setTrack('title');
    this.hud.root.classList.add('hidden-hud');
    this.player.mesh.visible = false;
    if (!instant) this._titleT = 0;
    this.hud.setDevice(this.input.device);
    const info = SaveGame.peek();
    const cls = info && `${CLASSES[info.classId]?.icon || ''} ${CLASS_NAMES[info.classId]?.[info.body || CLASS_LOOK_DEFAULTS[info.classId]?.body] || ''}`;
    const T = TITLE_SCREEN;
    this.menu.onClose = null;
    this.menu.show({
      variant: 'title',
      title: `<img class="title-logo${instant ? ' instant' : ''}" src="${BRAND.logo}" alt="${BRAND.name}"
>`,
      onBack: () => {},
      options: [
        ...(info ? [{ label: ':arr_right: Weiterspielen', note: `${info.name} · ${cls} · Lv ${info.level}`, action: () => this._continueGame() }] : []),
        { label: ':skillpoint: Neues Spiel', action: () => this._newGameFromTitle() },
        { label: ':touch_stick: Steuerung mit', note: this._inputModeName(), action: () => {
          this._cycleInputMode(); this._showTitle(true);
          const btns = this.menu.el.querySelectorAll('button[data-opt]'); this.menu.nav.focus(btns[btns.length - 1]);
        } },
      ],
    });
    this.menu.el.classList.toggle('title-instant', instant);
    for (const [k, v] of [['--logo-delay', T.logoDelay], ['--logo-fade', T.logoFade], ['--menu-delay', T.menuDelay]]) this.menu.el.style.setProperty(k, `${v}s`);
  }

  /** Layout-Editor der Touch-Tasten (aus den Optionen) */
  _editTouch() {
    this._leaveMenu();
    this.state = 'touchedit';
    this.hud.root.classList.remove('hidden-hud');
    this.hud.root.classList.add('touch-editing');
    this.input.use('touch');
    this.touchUi.edit(() => { this.hud.root.classList.remove('touch-editing'); this._showOptions(10); });
  }

  /** Name der bevorzugten Eingabeart (Optionen, Titel) */
  _inputModeName() {
    const m = INPUT_MODES[Settings.get('inputMode') || this.input.mode];
    return `${m.icon} ${m.name}`;
  }

  _cycleInputMode() {
    const cur = Settings.get('inputMode') || this.input.mode;
    this.input.setPreferred(INPUT_MODE_ORDER[(INPUT_MODE_ORDER.indexOf(cur) + 1) % INPUT_MODE_ORDER.length]);
  }

  /**
   * Erster Start: „Wie möchtest du spielen?“ – Controller, Maus & Tastatur oder Touch.
   * Vorschlag nach Gerät (Touch-Bildschirm → Touch, Controller angeschlossen → Controller). Später in den Optionen änderbar.
   */
  _chooseInput(then) {
    this.state = 'title';
    this.music.setTrack('title');
    this.hud.root.classList.add('hidden-hud');
    this.player.mesh.visible = false;
    const suggest = this.input.suggest();
    this.menu.onClose = null;
    this.menu.show({
      variant: 'title', icon: ':touch_stick:', title: 'Wie möchtest du spielen?',
      text: '<small>Das kannst du später jederzeit in den Optionen ändern.</small>',
      focus: INPUT_MODE_ORDER.indexOf(suggest), onBack: () => {},
      options: INPUT_MODE_ORDER.map((m) => ({
        label: `${INPUT_MODES[m].icon} ${INPUT_MODES[m].name}`,
        note: m === suggest ? ':xp: empfohlen' : INPUT_MODES[m].note,
        action: () => { this.input.setPreferred(m); this.audio.unlock?.(); this.menu.close(); this.player.mesh.visible = true; then(); },
      })),
    });
  }

  /** Titelbildschirm: langsame Kamerafahrt hoch über Sonnental (Werte in src/data/brand.js) */
  _tickTitle(dt) {
    this.menu.update(dt);
    this._titleT = (this._titleT || 0) + dt;
    const o = TITLE_SCREEN.orbit, t = this._titleT;
    const a = -0.6 + (t / TITLE_SCREEN.flightSeconds) * Math.PI * 2;
    const ease = Math.min(1, t / 6), e = ease * ease * (3 - 2 * ease);   // am Anfang von etwas tiefer hinaufschweben
    const cam = this.rig.camera;
    const r = o.radius + Math.sin(a * 2) * o.sway;
    cam.position.set(o.center[0] + Math.sin(a) * r, o.height * (0.72 + 0.28 * e) + Math.sin(a * 3) * 2, o.center[2] + Math.cos(a) * r);
    const look = this._titleLook || (this._titleLook = new THREE.Vector3());
    look.set(o.center[0] + Math.sin(a + 0.9) * o.sway, o.lookHeight, o.center[2] + Math.cos(a + 0.9) * o.sway);
    cam.lookAt(look);
    this.world.followTarget(look);
  }

  _continueGame() {
    const d = SaveGame.load();
    if (!d) { this.hud.toast('Spielstand konnte nicht geladen werden'); this._newGameFromTitle(); return; }
    this.menu.close();
    const p = this.player;
    p.restore(d.player);
    p.mesh.visible = true;
    this.stash = (d.stash || []).slice(0, SHOP.stashSize);
    while (this.stash.length < SHOP.stashSize) this.stash.push(null);
    this.shopStock = d.shopStock?.length ? d.shopStock : makeShopStock(p.level, p.classId, SHOP.stockSize, this._shopArea());
    this.quest = { talkedToElder: false, bossDefeated: false, ...d.quest, log: { ...(d.quest?.log || {}) } };
    this.enemies.defeated = d.defeated || 0;
    // ältere Stände: Dorf-Wegstein ist immer aktiv
    this.waypoints = [...new Set([...START_WAYPOINTS, ...(d.waypoints || [])])];
    this.lastWaypoint = this.waypoints.includes(d.lastWaypoint) ? d.lastWaypoint : 'dorf';
    this.areasUnlocked = new Set(d.areas?.unlocked || []);
    this.areasSeen = new Set(d.areas?.seen || d.areas?.unlocked || []);
    this.postStock = d.postStock || [];
    this.mountStock = d.mountStock || [];
    this.settlement.fromSave(d.settlement);
    this.services.fromSave(d.services);
    this.board.restore();
    if (this.settlement.rescuedCount()) this._buildArea('village', AREAS.village.spawn);   // Bauplätze/Häuser aus dem Spielstand
    this._preloadAreas();
    // Bedingung inzwischen erfüllt (z. B. älterer Spielstand nach Kribbelbein)? Dann mit Meldung freischalten
    setTimeout(() => this.state === 'play' && this._checkAreaUnlocks(), 2500);
    this.mapData.restore(d.mapReveal);
    this.lootState = { sinceLegendary: 0, ...(d.lootState || {}) };
    this.mapData.revealAll('village');
    for (const w of this.waypointStones) setWaypointLit(w, this.waypoints.includes(w.id), true);
    this._placePlayer(AREAS.village.spawn);
    this._refreshLabels();
    this._startPlaying();
    this.effects.sparkleUp(p.position, 0xfff3b0);
    this.hud.toast(`Willkommen zurück, ${p.name}! :sparkle:`);
    if (p.treeRefunded !== undefined) {   // alter Spielstand: neuer großer Baum, alle Punkte zurück
      const n = p.treeRefunded + 0;
      delete p.treeRefunded;
      setTimeout(() => this.hud.showBanner(':tree: Neuer verwobener Fertigkeitsbaum – mit Elementen!',
        `Alle Skillpunkte sind zurück (${p.skillPoints} frei) – verteile sie neu mit ${this.hud.btn('inventory')}`, 6), 2200);
      if (n >= 0) SaveGame.save(this);
    }
  }

  _newGameFromTitle() {
    this.menu.close();
    this.player.mesh.visible = true;
    this._placePlayer(AREAS.village.spawn);
    this._startCreation(this.hudRoot);
  }

  _startPlaying() {
    this.state = 'play';
    this.music.setTrack(this.world.area.music || this.world.areaId);
    this.hud.root.classList.remove('hidden-hud');
    this.hud.setPlayer(this.player);
    this.rig.snapTo(this.player.position);
  }

  /** Speichern (localStorage). `loud` zeigt eine Meldung. */
  _save(loud) {
    const ok = SaveGame.save(this);
    if (loud) this.hud.toast(ok ? 'Spiel gespeichert :save:' : 'Speichern hat nicht geklappt :face:');
    return ok;
  }

}
