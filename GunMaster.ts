/* 
Gunmaster by Jaywalker
Uses the Spawn System by Sygnano ( https://github.com/Sygnano/BF6-Portal-ClassicTDM )
*/

//#region Classes

class GunMasterPlayer {
    ID: string;
    IsAi: boolean;
    ModPlayer: mod.Player;
    Team: mod.Team;
    IsDeployed: boolean = false;
    LastDeployTime: number = -1;
    LastLoadoutCheckTime: number = -1;
    Level: number;
    CurrentLevelKills: number;
    TotalKills: number;
    TotalDeaths: number;
    IndicatorLevel: number = 0;
    LastIndicatorPosX: number = 0;
    KillIndicatorStates: Map<string, boolean> = new Map<string, boolean>();
    QueuedAnimations: QueuedAnimation[] = [];

    constructor (modPlayer: mod.Player, team: mod.Team, level: number = 0) {
        this.ModPlayer = modPlayer;
        this.Team = team;
        this.IsAi = mod.GetSoldierState(this.ModPlayer, mod.SoldierStateBool.IsAISoldier);
        this.Level = level;
        this.CurrentLevelKills = 0;
        this.ID = this.makeId(8);
        this.TotalKills = 0;
        this.TotalDeaths = 0;
    }

    public AddLevel(){
        this.Level++;
        this.CurrentLevelKills = 0;
    }

    public TakeLevel(){
        this.Level--;
        if (this.GetCurrentWeaponSet())
            this.CurrentLevelKills = this.GetCurrentWeaponSet().KillsNeeded - 1;
    }

    public GetCurrentWeaponSet(): WeaponLevelSet{
        return CurrentGunMasterSet.WeaponSets[this.Level];
    }

    private makeId(length: number) {
        var result = '';
        var characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        var charactersLength = characters.length;
        for ( var i = 0; i < length; i++ ) {
            result += characters.charAt(Math.floor(Math.random() * charactersLength));
        }
        return result;
    }
}

class WeaponLevelSet {
    KillsNeeded: number;
    InventorySlot: mod.InventorySlots;
    Weapon: mod.Weapons | undefined;
    Gadget: mod.Gadgets | undefined;
    Attachments: mod.WeaponAttachments[] | undefined;
    StartingAmmo: number;
    WeaponPack: mod.WeaponPackage | undefined;

    constructor(killsNeeded: number, invSlot: mod.InventorySlots, weapon: mod.Weapons | undefined, gadget: mod.Gadgets | undefined = undefined, startingAmmo: number = -1, attachments: mod.WeaponAttachments[] | undefined = undefined){
        this.KillsNeeded = killsNeeded;
        this.InventorySlot = invSlot;
        this.Weapon = weapon;
        this.Gadget = gadget;
        this.Attachments = attachments;
        this.StartingAmmo = startingAmmo;
        this.WeaponPack = this.CreateWeaponPack();
    }

    public CreateWeaponPack(): mod.WeaponPackage | undefined {
        if (this.Attachments) {
            var weaponPack = mod.CreateNewWeaponPackage();
            this.Attachments.forEach(attachment => {
                mod.AddAttachmentToWeaponPackage(attachment, weaponPack);
            });
            return weaponPack;
        }
        return undefined;
    }
}

class Vector {
    X: number;
    Y: number;
    Z: number;

    constructor(x: number = 0, y: number = 0, z: number = 0){
        this.X = x;
        this.Y = y;
        this.Z = z;
    }

    public ToMod(): mod.Vector {
        return mod.CreateVector(this.X, this.Y, this.Z)
    }

    public static FromMod(modVector: mod.Vector): Vector{
        return new Vector(mod.XComponentOf(modVector), mod.YComponentOf(modVector), mod.ZComponentOf(modVector));
    }

    public Multiply(factor: number): Vector {
        return new Vector(this.X * factor, this.Y * factor, this.Z * factor);
    }

    public ToString(): string {
        return `X: ${this.X} Y: ${this.Y} Z: ${this.Z}`;
    }
}

class Color extends Vector {
    
    public static FromHex(hexString: string): Color{
        var shorthandRegex = /^#?([a-f\d])([a-f\d])([a-f\d])$/i;
        hexString = hexString.replace(shorthandRegex, function(m, r, g, b) {
            return r + r + g + g + b + b;
        });

        var result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hexString);
        if (result)
            return Color.FromRGB255(parseInt(result[1], 16), parseInt(result[2], 16), parseInt(result[3], 16));
        return new Color();
    }

    public static FromRGB255(r: number = 0, g: number = 0, b: number = 0): Color{
        return new Color(r / 255, g / 255, b / 255);
    }
}

class QueuedAnimation {
    Target: undefined | mod.Player | mod.Team;
    Prop: AnimationProperty;
    WidgetId: string;
    From: any;
    To: any;
    Length: number;
    Easing: Easing;
    Finished: boolean = false;

    private t: number = 0;
    private widget: mod.UIWidget | undefined;

    constructor(prop: AnimationProperty, widgetId: string, from: any, to: any, length: number = 1, easing: Easing = Easing.Linear){
        this.Prop = prop;
        this.WidgetId = widgetId;
        this.From = from;
        this.To = to;
        this.Length = Math.max(0.01, length);
        this.Easing = easing;
    }

    public HandleAnimation() {
        if (!this.widget){
            this.widget = mod.FindUIWidgetWithName(this.WidgetId);
            if (!this.widget)
                return;
        }        
        if (this.t >= 1){
            this.Finished = true;
            return;
        }
        this.t += 0.016 / this.Length;
        switch (this.Prop) {
            case AnimationProperty.TextAlpha:
                const lerpedTextAlphaValue = Lerp(this.From, this.To, this.t, this.Easing);
                mod.SetUITextAlpha(this.widget, lerpedTextAlphaValue);
                break;
            case AnimationProperty.BgAlpha:
                const lerpedBgAlphaValue = Lerp(this.From, this.To, this.t, this.Easing);
                mod.SetUIWidgetBgAlpha(this.widget, lerpedBgAlphaValue);
                break;
            case AnimationProperty.Position:
                const lerpedPositionValueX = Lerp(this.From.X, this.To.X, this.t, this.Easing);
                const lerpedPositionValueY = Lerp(this.From.Y, this.To.Y, this.t, this.Easing);
                mod.SetUIWidgetPosition(this.widget, vec2(lerpedPositionValueX, lerpedPositionValueY).ToMod());
                break;
            case AnimationProperty.Size:
                const lerpedSizeValueX = Lerp(this.From.X, this.To.X, this.t, this.Easing);
                const lerpedSizeValueY = Lerp(this.From.Y, this.To.Y, this.t, this.Easing);
                mod.SetUIWidgetSize(this.widget, vec2(lerpedSizeValueX, lerpedSizeValueY).ToMod());
                break;
            case AnimationProperty.BgColor:
                const lerpedColor = LerpColor(this.From, this.To, this.t, this.Easing);
                mod.SetUIWidgetBgColor(this.widget, lerpedColor.ToMod());
                break;
        }
    }
}

//#endregion

//#region Enums

enum AnimationProperty {
    Position,
    Size,
    BgColor,
    BgAlpha,
    TextAlpha
}

enum Easing {
    Linear,
    SinOut
}

//#endregion

//#region GunMasterSets

interface GunMasterSet {
    WeaponSets: WeaponLevelSet[]
}


const ReversedGunMaster: GunMasterSet = {
    WeaponSets: [
        new WeaponLevelSet(2, mod.InventorySlots.PrimaryWeapon, mod.Weapons.Sniper_SV_98, undefined, 11, [
                mod.WeaponAttachments.Scope_PVQ_31_400x,
                mod.WeaponAttachments.Right_5_mW_Red,
                mod.WeaponAttachments.Ergonomic_DLC_Bolt,
            ]),
        new WeaponLevelSet(2, mod.InventorySlots.PrimaryWeapon, mod.Weapons.DMR_M39_EMR, undefined, 21, [
                mod.WeaponAttachments.Scope_PVQ_31_400x,
                mod.WeaponAttachments.Bottom_Classic_Vertical,
                mod.WeaponAttachments.Muzzle_Flash_Hider,
            ]),
        new WeaponLevelSet(2, mod.InventorySlots.PrimaryWeapon, mod.Weapons.AssaultRifle_L85A3, undefined, 37, [
                mod.WeaponAttachments.Scope_PVQ_31_400x,
                mod.WeaponAttachments.Barrel_646mm_Cut,
                mod.WeaponAttachments.Bottom_Classic_Vertical,
                mod.WeaponAttachments.Magazine_36rnd_Magazine,
            ]),
        new WeaponLevelSet(2, mod.InventorySlots.PrimaryWeapon, mod.Weapons.LMG_L110, undefined, 100, [
                mod.WeaponAttachments.Scope_BF_2M_250x,
                mod.WeaponAttachments.Right_5_mW_Red,
                mod.WeaponAttachments.Bottom_Classic_Vertical,
            ]),
        new WeaponLevelSet(2, mod.InventorySlots.PrimaryWeapon, mod.Weapons.AssaultRifle_SOR_556_Mk2, undefined, 31, [
                mod.WeaponAttachments.Scope_SU_123_150x,
                mod.WeaponAttachments.Right_5_mW_Red,
                mod.WeaponAttachments.Bottom_Classic_Vertical,
            ]),
        new WeaponLevelSet(2, mod.InventorySlots.PrimaryWeapon, mod.Weapons.Carbine_GRT_BC, undefined, 31, [
                mod.WeaponAttachments.Scope_Mini_Flex_100x,
                mod.WeaponAttachments.Right_5_mW_Red,
                mod.WeaponAttachments.Bottom_Classic_Vertical,
            ]),
        new WeaponLevelSet(2, mod.InventorySlots.PrimaryWeapon, mod.Weapons.AssaultRifle_TR_7, undefined, 31, [
                mod.WeaponAttachments.Scope_SU_123_150x,
                mod.WeaponAttachments.Right_5_mW_Red,
                mod.WeaponAttachments.Bottom_Classic_Vertical,
                mod.WeaponAttachments.Magazine_30rnd_Magazine,
            ]),
        new WeaponLevelSet(2, mod.InventorySlots.PrimaryWeapon, mod.Weapons.AssaultRifle_M433, undefined, 31, [
                mod.WeaponAttachments.Scope_Mini_Flex_100x,
                mod.WeaponAttachments.Right_5_mW_Red,
            ]),
        new WeaponLevelSet(2, mod.InventorySlots.PrimaryWeapon, mod.Weapons.Shotgun__185KS_K, undefined, 9, [
                mod.WeaponAttachments.Scope_Iron_Sights,
                mod.WeaponAttachments.Ammo_Flechette,
            ]),
        new WeaponLevelSet(2, mod.InventorySlots.PrimaryWeapon, mod.Weapons.Shotgun_M1014, undefined, 7, [
                mod.WeaponAttachments.Scope_Iron_Sights,
                mod.WeaponAttachments.Ammo_Buckshot,
            ]),
        new WeaponLevelSet(2, mod.InventorySlots.PrimaryWeapon, mod.Weapons.SMG_USG_90, undefined, 51, [
                mod.WeaponAttachments.Scope_Mini_Flex_100x,
            ]),
        new WeaponLevelSet(2, mod.InventorySlots.PrimaryWeapon, mod.Weapons.SMG_PW7A2, undefined, 41, [
                mod.WeaponAttachments.Scope_Iron_Sights,
                mod.WeaponAttachments.Muzzle_Long_Suppressor,
            ]),
        new WeaponLevelSet(2, mod.InventorySlots.SecondaryWeapon, mod.Weapons.Sidearm_M44, undefined, 6, [
                mod.WeaponAttachments.Scope_Iron_Sights,
                mod.WeaponAttachments.Barrel_837_Long,
            ]),
        new WeaponLevelSet(2, mod.InventorySlots.SecondaryWeapon, mod.Weapons.Sidearm_P18, undefined, 18, [
                mod.WeaponAttachments.Scope_Iron_Sights,
                mod.WeaponAttachments.Bottom_Flashlight,
            ]),
        new WeaponLevelSet(2, mod.InventorySlots.SecondaryWeapon, mod.Weapons.Sidearm_M45A1, undefined, 12, [
                mod.WeaponAttachments.Scope_Iron_Sights,
            ]),
        new WeaponLevelSet(1, mod.InventorySlots.GadgetOne, undefined, mod.Gadgets.Launcher_High_Explosive),
        new WeaponLevelSet(1, mod.InventorySlots.MeleeWeapon, undefined, mod.Gadgets.Melee_Combat_Knife)
    ]
}

const StandardGunMaster: GunMasterSet = {
    WeaponSets: [
        new WeaponLevelSet(2, mod.InventorySlots.SecondaryWeapon, mod.Weapons.Sidearm_M45A1, undefined, 12, [
                mod.WeaponAttachments.Scope_Iron_Sights,
            ]),
        new WeaponLevelSet(2, mod.InventorySlots.SecondaryWeapon, mod.Weapons.Sidearm_P18, undefined, 18, [
                mod.WeaponAttachments.Scope_Iron_Sights,
                mod.WeaponAttachments.Bottom_Flashlight,
            ]),
        new WeaponLevelSet(2, mod.InventorySlots.SecondaryWeapon, mod.Weapons.Sidearm_M44, undefined, 6, [
                mod.WeaponAttachments.Scope_Iron_Sights,
                mod.WeaponAttachments.Barrel_837_Long,
            ]),
        new WeaponLevelSet(2, mod.InventorySlots.PrimaryWeapon, mod.Weapons.SMG_PW7A2, undefined, 41, [
                mod.WeaponAttachments.Scope_Iron_Sights,
                mod.WeaponAttachments.Muzzle_Long_Suppressor,
            ]),
        new WeaponLevelSet(2, mod.InventorySlots.PrimaryWeapon, mod.Weapons.SMG_USG_90, undefined, 51, [
                mod.WeaponAttachments.Scope_Mini_Flex_100x,
            ]),
        new WeaponLevelSet(2, mod.InventorySlots.PrimaryWeapon, mod.Weapons.Shotgun_M1014, undefined, 7, [
                mod.WeaponAttachments.Scope_Iron_Sights,
                mod.WeaponAttachments.Ammo_Buckshot,
            ]),
        new WeaponLevelSet(2, mod.InventorySlots.PrimaryWeapon, mod.Weapons.Shotgun__185KS_K, undefined, 9, [
                mod.WeaponAttachments.Scope_Iron_Sights,
                mod.WeaponAttachments.Ammo_Flechette,
            ]),
        new WeaponLevelSet(2, mod.InventorySlots.PrimaryWeapon, mod.Weapons.AssaultRifle_M433, undefined, 31, [
                mod.WeaponAttachments.Scope_Mini_Flex_100x,
                mod.WeaponAttachments.Right_5_mW_Red,
            ]),
        new WeaponLevelSet(2, mod.InventorySlots.PrimaryWeapon, mod.Weapons.AssaultRifle_TR_7, undefined, 31, [
                mod.WeaponAttachments.Scope_SU_123_150x,
                mod.WeaponAttachments.Right_5_mW_Red,
                mod.WeaponAttachments.Bottom_Classic_Vertical,
                mod.WeaponAttachments.Magazine_30rnd_Magazine,
            ]),
        new WeaponLevelSet(2, mod.InventorySlots.PrimaryWeapon, mod.Weapons.Carbine_GRT_BC, undefined, 31, [
                mod.WeaponAttachments.Scope_Mini_Flex_100x,
                mod.WeaponAttachments.Right_5_mW_Red,
                mod.WeaponAttachments.Bottom_Classic_Vertical,
            ]),
        new WeaponLevelSet(2, mod.InventorySlots.PrimaryWeapon, mod.Weapons.AssaultRifle_SOR_556_Mk2, undefined, 31, [
                mod.WeaponAttachments.Scope_SU_123_150x,
                mod.WeaponAttachments.Right_5_mW_Red,
                mod.WeaponAttachments.Bottom_Classic_Vertical,
            ]),
        new WeaponLevelSet(2, mod.InventorySlots.PrimaryWeapon, mod.Weapons.LMG_L110, undefined, 100, [
                mod.WeaponAttachments.Scope_BF_2M_250x,
                mod.WeaponAttachments.Right_5_mW_Red,
                mod.WeaponAttachments.Bottom_Classic_Vertical,
            ]),
        new WeaponLevelSet(2, mod.InventorySlots.PrimaryWeapon, mod.Weapons.AssaultRifle_L85A3, undefined, 37, [
                mod.WeaponAttachments.Scope_PVQ_31_400x,
                mod.WeaponAttachments.Barrel_646mm_Cut,
                mod.WeaponAttachments.Bottom_Classic_Vertical,
                mod.WeaponAttachments.Magazine_36rnd_Magazine,
            ]),
        new WeaponLevelSet(2, mod.InventorySlots.PrimaryWeapon, mod.Weapons.DMR_M39_EMR, undefined, 21, [
                mod.WeaponAttachments.Scope_PVQ_31_400x,
                mod.WeaponAttachments.Bottom_Classic_Vertical,
                mod.WeaponAttachments.Muzzle_Flash_Hider,
            ]),
        new WeaponLevelSet(2, mod.InventorySlots.PrimaryWeapon, mod.Weapons.Sniper_SV_98, undefined, 11, [
                mod.WeaponAttachments.Scope_PVQ_31_400x,
                mod.WeaponAttachments.Right_5_mW_Red,
                mod.WeaponAttachments.Ergonomic_DLC_Bolt,
            ]),
        new WeaponLevelSet(1, mod.InventorySlots.GadgetOne, undefined, mod.Gadgets.Launcher_High_Explosive),
        new WeaponLevelSet(1, mod.InventorySlots.MeleeWeapon, undefined, mod.Gadgets.Melee_Combat_Knife)
    ]
}

const CursedGunMaster: GunMasterSet = {
    WeaponSets: [
        new WeaponLevelSet(1, mod.InventorySlots.ClassGadget, undefined, mod.Gadgets.Class_Repair_Tool, undefined, undefined),
        new WeaponLevelSet(2, mod.InventorySlots.PrimaryWeapon, mod.Weapons.SMG_KV9, undefined, 18, [
                mod.WeaponAttachments.Scope_SF_G2_500x,
                mod.WeaponAttachments.Muzzle_Linear_Comp,
                mod.WeaponAttachments.Barrel_55_Fluted,
                mod.WeaponAttachments.Bottom_Compact_Handstop,
                mod.WeaponAttachments.Ammo_Tungsten_Core
            ]),
        new WeaponLevelSet(1, mod.InventorySlots.GadgetOne, undefined, mod.Gadgets.Misc_Defibrillator, undefined, undefined),
        new WeaponLevelSet(2, mod.InventorySlots.PrimaryWeapon, mod.Weapons.Sniper_PSR, undefined, 3, [
                mod.WeaponAttachments.Scope_R_VPS_1000x,
                mod.WeaponAttachments.Muzzle_Standard_Suppressor,
                mod.WeaponAttachments.Barrel_26_Factory,
                mod.WeaponAttachments.Scope_Anti_Glare_Coating,
                mod.WeaponAttachments.Ammo_Tungsten_Core
            ]),
        new WeaponLevelSet(1, mod.InventorySlots.GadgetOne, undefined, mod.Gadgets.Deployable_EOD_Bot, undefined, undefined),
        new WeaponLevelSet(2, mod.InventorySlots.PrimaryWeapon, mod.Weapons.LMG_M_60, undefined, 10, [
                mod.WeaponAttachments.Scope_LDS_450x,
                mod.WeaponAttachments.Muzzle_Standard_Suppressor,
                mod.WeaponAttachments.Barrel_17_Fluted,
                mod.WeaponAttachments.Ammo_Tungsten_Core
            ]),
        new WeaponLevelSet(1, mod.InventorySlots.GadgetOne, undefined, mod.Gadgets.Misc_Anti_Personnel_Mine, undefined, undefined),
        new WeaponLevelSet(2, mod.InventorySlots.Throwable, undefined, mod.Gadgets.Throwable_Throwing_Knife, undefined, undefined),
    ]
}

//#endregion

//#region Global Constants & Variables

const GunMasterVariants = [
    StandardGunMaster,
    ReversedGunMaster
]

const startSpawnPointID: number = 9001;

const spawners: mod.Vector[] = [];

let GunMasterPlayers: GunMasterPlayer[] = [];
let CurrentGunMasterSet: GunMasterSet = StandardGunMaster;
let GameEnded = false;

//#endregion

//#region Helper Functions

function vec3(x : number, y : number, z : number): Vector {
    return new Vector(x, y, z);
}

function vec2(x : number, y : number): Vector {
    return new Vector(x, y);
}

function LerpColor(a: Color, b: Color, t: number, easing: Easing){
    return new Color(
        Lerp(a.X, b.X, t, easing),
        Lerp(a.Y, b.Y, t, easing),
        Lerp(a.Z, b.Z, t, easing)
    );
}

function lerpClamped(a: number, b: number, t: number): number {
    t = Math.max(0, Math.min(1, t));
    return a + (b - a) * t;
}

function easeSinOut(t: number): number {
    return Math.sin((t * Math.PI) / 2.0);
}

function Lerp(a: number, b: number, t: number, easing: Easing){
    switch (easing) {
        case Easing.Linear:
            return lerpClamped(a, b, t);
        case Easing.SinOut:
            return lerpClamped(a, b, easeSinOut(t));
    }
}

function AutoTeamBalance(ggPlayer: GunMasterPlayer){
    const team1 = mod.GetTeam(1);
    const team2 = mod.GetTeam(2);
    const team1Humans = GunMasterPlayers.filter((s) => mod.Equals(s.Team, team1) && !s.IsAi).length;
    const team2Humans = GunMasterPlayers.filter((s) => mod.Equals(s.Team, team2) && !s.IsAi).length;
    let targetTeam = team1;
    if (team1Humans > team2Humans){
        targetTeam = team2;
    }
    if (!mod.Equals(ggPlayer.Team, targetTeam)){
        mod.SetTeam(ggPlayer.ModPlayer, targetTeam);
    }
}

function log(...args: any[]): void {
    const now = new Date();
    const time = now.toLocaleTimeString('de-DE', { hour12: false }); // z.B. "14:37:08"
    console.log(`[${time}]`, ...args);
}

//#endregion

//#region Mod Events

export async function OnGameModeStarted() {
    GameEnded = false;
    createSpawnPoints();
    CurrentGunMasterSet = GunMasterVariants[Math.floor(Math.random() * GunMasterVariants.length)];
    mod.SetSpawnMode(mod.SpawnModes.Deploy);
    mod.EnableAllPlayerDeploy(true);
    mod.SetScoreboardType(mod.ScoreboardType.CustomFFA);
    mod.SetScoreboardHeader(mod.Message(mod.stringkeys.scoreboard.header));
    mod.SetScoreboardColumnNames(
        mod.Message(mod.stringkeys.scoreboard.LVL),
        mod.Message(mod.stringkeys.scoreboard.Kills),
        mod.Message(mod.stringkeys.scoreboard.Deaths)
    );
    mod.SetScoreboardColumnWidths(40, 40, 40);
    
    log("Player Count: ", GunMasterPlayers.length);
    GunMasterPlayers.forEach(player => {
        player.CurrentLevelKills = 0;
        player.IndicatorLevel = 0;
        player.IsDeployed = false;
        player.LastDeployTime = 0;
        player.TotalDeaths = 0;
        player.TotalKills = 0;
        player.Level = 0;
        log("Spawning Player: ", player.ID);
        if (player.IsAi){
            mod.AIEnableShooting(player.ModPlayer, true);
        } else {
            mod.EnableAllInputRestrictions(player.ModPlayer, false);
        }
    });
}


export async function OnPlayerDied(eventPlayer: mod.Player, eventOtherPlayer: mod.Player, eventDeathType: mod.DeathType, eventWeaponUnlock: mod.WeaponUnlock) {
    let ggPlayer = GetGunMasterPlayer(eventPlayer);
    if (!ggPlayer)
        return;

    ggPlayer.IsDeployed = false;
    ggPlayer.TotalDeaths++;
    UpdateScoreboard(ggPlayer);
    await mod.Wait(2);
    if (GameEnded){
        return;
    }
    mod.UndeployPlayer(ggPlayer.ModPlayer);
}

export function OnPlayerUndeploy(eventPlayer: mod.Player){
    let ggPlayer = GetGunMasterPlayer(eventPlayer);
    if (!ggPlayer)
        return;

    ggPlayer.IsDeployed = false;
}

export async function OnPlayerEarnedKill(eventPlayer: mod.Player, eventOtherPlayer: mod.Player, eventDeathType: mod.DeathType, eventWeaponUnlock: mod.WeaponUnlock){

    if (mod.Equals(eventPlayer, eventOtherPlayer))
        return; //Self-Kill

    let ggPlayer = GetGunMasterPlayer(eventPlayer);
    if (!ggPlayer)
        return;

    ggPlayer.TotalKills++;
    const levelWeaponKill = CheckCorrectPlayerWeaponEquipped(ggPlayer);

    if (levelWeaponKill) {
        console.log("Player " + ggPlayer.ID + " hit a level kill");
        ggPlayer.CurrentLevelKills++;
        if (ggPlayer.CurrentLevelKills >= ggPlayer.GetCurrentWeaponSet().KillsNeeded) {
            ggPlayer.CurrentLevelKills = 0;
            await AddPlayerLevel(ggPlayer);
        }
    } else {
        let wasMeleeKill = mod.IsInventorySlotActive(ggPlayer.ModPlayer, mod.InventorySlots.MeleeWeapon);

        if (wasMeleeKill) {
            DemotePlayer(eventOtherPlayer, ggPlayer);
        }
    }

    GunMasterPlayers.forEach(allPlayer => {
        if (!allPlayer.IsAi){
            for (let levelIndex = 0; levelIndex < CurrentGunMasterSet.WeaponSets.length; levelIndex++) {
                const currentLevelPlayers = GunMasterPlayers.filter((s) => s.Level == levelIndex).length;
                const weaponPlayerCountId = `ID_WEAPON_PC_${levelIndex}_` + allPlayer.ID;
                const widget = mod.FindUIWidgetWithName(weaponPlayerCountId);
                mod.SetUITextLabel(widget, mod.Message(mod.stringkeys.ui.plCount, currentLevelPlayers));
                mod.SetUIWidgetVisible(widget, currentLevelPlayers > 0);
            }
        }        
    });

    UpdateScoreboard(ggPlayer);
    if (!ggPlayer.IsAi)
        DisplayGunMasterLevelHud(ggPlayer);
}

export function OnPlayerDeployed(eventPlayer: mod.Player) {
    // Teleport player to a donut
    if (!GameEnded) {
        mod.Teleport(
            eventPlayer,
            getFurthestSpawnPointFromEnemies(eventPlayer),
            0,
        );
    }

    let ggPlayer = GetGunMasterPlayer(eventPlayer);
    if (!ggPlayer){
        return;
    }
    ggPlayer.IsDeployed = true;
    ggPlayer.LastDeployTime = mod.GetMatchTimeElapsed();
    ApplyPlayerLoadoutForCurrentLevel(ggPlayer);
    if (ggPlayer.IsAi){
        AiDeployed(ggPlayer);
    } else {
        HumanDeployed(ggPlayer);
    }
}

export function OnPlayerJoinGame(eventPlayer: mod.Player) {
    if (!GunMasterPlayers.some(p => mod.Equals(p.ModPlayer, eventPlayer))) {
        GunMasterPlayers.push(new GunMasterPlayer(eventPlayer, mod.GetTeam(eventPlayer)));
    }
    let ggPlayer = GetGunMasterPlayer(eventPlayer);
    if (!ggPlayer){
        return;
    }

    if (!ggPlayer.IsAi){
        AutoTeamBalance(ggPlayer);
    }
}

export function OnPlayerLeaveGame(eventNumber: number){
    CleanupDisconnectedPlayers();
}

function CleanupDisconnectedPlayers() {
    for (let i = GunMasterPlayers.length - 1; i >= 0; i--) {
        const ggp = GunMasterPlayers[i];
        if (!mod.IsPlayerValid(ggp.ModPlayer)) {
            GunMasterPlayers.splice(i, 1);
        }
    }
}

export function OnPlayerSwitchTeam(eventPlayer: mod.Player, eventTeam: mod.Team){    
    let ggPlayer = GetGunMasterPlayer(eventPlayer);
    if (!ggPlayer){
        return;
    }
    ggPlayer.Team = eventTeam;
}

export async function OngoingPlayer(eventPlayer: mod.Player){
    let ggPlayer = GetGunMasterPlayer(eventPlayer);
    if (!ggPlayer){
        return;
    }

    if (mod.GetMatchTimeElapsed() - ggPlayer.LastLoadoutCheckTime > 2){
        ggPlayer.LastLoadoutCheckTime = mod.GetMatchTimeElapsed();
        if (!CheckCorrectPlayerWeaponEquipped(ggPlayer))
        {
            const isMeleeSlotActive = mod.IsInventorySlotActive(ggPlayer.ModPlayer, mod.InventorySlots.MeleeWeapon);
            if (!isMeleeSlotActive){
                mod.DisplayHighlightedWorldLogMessage(mod.Message(mod.stringkeys.illegalKit), ggPlayer.ModPlayer);
                ApplyPlayerLoadoutForCurrentLevel(ggPlayer);
            }
        }
    }
    
    ggPlayer.QueuedAnimations.forEach(anim => {
        anim.HandleAnimation();
    });
    ggPlayer.QueuedAnimations = ggPlayer.QueuedAnimations.filter((s) => !s.Finished);

    await mod.Wait(.008);
}

//#endregion

//#region SpawnSystem

function createSpawnPoints() {
    let spawnPointId = startSpawnPointID;
    do {
        const spawnPoint = mod.GetSpatialObject(spawnPointId); // Even with an invalid ID it returns a SpawnObject so we have to check it by "hand"
        const spawnPointPosition = mod.GetObjectPosition(spawnPoint);
        const spawnPointX = mod.XComponentOf(spawnPointPosition);
        const spawnPointY = mod.YComponentOf(spawnPointPosition);
        const spawnPointZ = mod.ZComponentOf(spawnPointPosition);

        if (spawnPointX < 0.01 && spawnPointY < 0.01 && spawnPointZ < 0.01) {
            // So far the only way I know to check if something exists
            break;
        }

        spawners.push(mod.CreateVector(spawnPointX, spawnPointY, spawnPointZ));
        spawnPointId++;
    } while (spawnPointId);
}

function getFurthestSpawnPointFromEnemies(respawnedPlayer: mod.Player): mod.Vector {
    const players = mod.AllPlayers();

    let furthestSpawnPoint = spawners[0];
    let furthestSpawnPointDistance = 0;

    for (const spawnPointVector of spawners) {
        let nearestPlayerDistance = 999999999;

        for (let i = 0; i < mod.CountOf(players); i++) {
            const player: mod.Player = mod.ValueInArray(players, i);

            if (
                mod.GetSoldierState(player, mod.SoldierStateBool.IsDead) ||
                mod.Equals(mod.GetTeam(player), mod.GetTeam(respawnedPlayer))
            ) {
                continue;
            }

            const playerVector = mod.GetSoldierState(player, mod.SoldierStateVector.GetPosition);
            const distanceBetween = mod.DistanceBetween(spawnPointVector, playerVector);

            nearestPlayerDistance = Math.min(nearestPlayerDistance, distanceBetween);
        }

        if (furthestSpawnPointDistance < nearestPlayerDistance) {
            furthestSpawnPoint = spawnPointVector;
            furthestSpawnPointDistance = nearestPlayerDistance;
        }
    }

    return furthestSpawnPoint;
}

//#endregion

//#region GunMaster Functions

function CheckCorrectPlayerWeaponEquipped(ggPlayer: GunMasterPlayer): boolean {
    if (!ggPlayer.IsDeployed || mod.GetMatchTimeElapsed() - ggPlayer.LastDeployTime < 2)
        return true;
    const playerWeaponSet = ggPlayer.GetCurrentWeaponSet();
    const isCorrectSlotActive = playerWeaponSet.InventorySlot == mod.InventorySlots.Throwable || mod.IsInventorySlotActive(ggPlayer.ModPlayer, playerWeaponSet.InventorySlot);
    let correctWeaponEquipped = false;
    if (playerWeaponSet.Weapon) {
        correctWeaponEquipped = mod.HasEquipment(ggPlayer.ModPlayer, playerWeaponSet.Weapon);
    } else if (playerWeaponSet.Gadget){
        correctWeaponEquipped = mod.HasEquipment(ggPlayer.ModPlayer, playerWeaponSet.Gadget);
    }
    return correctWeaponEquipped && isCorrectSlotActive;
}

async function AddPlayerLevel(ggPlayer: GunMasterPlayer) {
    ggPlayer.AddLevel();
    mod.SetGameModeScore(ggPlayer.ModPlayer, ggPlayer.Level);
    UpdateScoreboard(ggPlayer);
    if (!await CheckWinCondition(ggPlayer)){
        ApplyPlayerLoadoutForCurrentLevel(ggPlayer);
    }
}

async function CheckWinCondition(ggPlayer: GunMasterPlayer): Promise<boolean> {
    if (ggPlayer.Level >= CurrentGunMasterSet.WeaponSets.length) {
        GameEnded = true;
        mod.DeployAllPlayers();
        mod.EnableAllPlayerDeploy(false);
        GunMasterPlayers.forEach(player => {
            if (player.IsAi){
                mod.UndeployPlayer(player.ModPlayer);
            } else {
                mod.EnableAllInputRestrictions(player.ModPlayer, true);
            }
        });
        await mod.Wait(.5);
        DisplayGameEndScreen();
        await mod.Wait(2);
        mod.EndGameMode(ggPlayer.ModPlayer);
        await mod.Wait(5);
        HideGameEndScreen();
        return true;
    }
    return false;
}

function DemotePlayer(eventPlayer: mod.Player, demotedBy: GunMasterPlayer) {
    let ggPlayer = GetGunMasterPlayer(eventPlayer);
    if (!ggPlayer)
        return;

    if (ggPlayer.Level == 0)
        return;
    
    mod.DisplayHighlightedWorldLogMessage(mod.Message(mod.stringkeys.demotion, ggPlayer.ModPlayer, demotedBy.ModPlayer));

    ggPlayer.CurrentLevelKills--;
    if (ggPlayer.CurrentLevelKills < 0) {
        ggPlayer.TakeLevel();
    }
}

function ApplyPlayerLoadoutForCurrentLevel(ggPlayer: GunMasterPlayer) {
    const currentWeaponPack = CurrentGunMasterSet.WeaponSets[ggPlayer.Level];
    ApplyWeapon(ggPlayer.ModPlayer, currentWeaponPack);
}

function ApplyWeapon(player: mod.Player, weaponSet: WeaponLevelSet){

    mod.RemoveEquipment(player, mod.InventorySlots.ClassGadget);
    mod.RemoveEquipment(player, mod.InventorySlots.GadgetOne);
    mod.RemoveEquipment(player, mod.InventorySlots.GadgetTwo);
    mod.RemoveEquipment(player, mod.InventorySlots.MiscGadget);
    mod.RemoveEquipment(player, mod.InventorySlots.PrimaryWeapon);
    mod.RemoveEquipment(player, mod.InventorySlots.SecondaryWeapon);
    mod.RemoveEquipment(player, mod.InventorySlots.Throwable);

    if (weaponSet.Weapon) {
        if (weaponSet.WeaponPack)
            mod.AddEquipment(player, weaponSet.Weapon, weaponSet.WeaponPack, weaponSet.InventorySlot);
        else
            mod.AddEquipment(player, weaponSet.Weapon, weaponSet.InventorySlot);
    } else if (weaponSet.Gadget) {
        mod.AddEquipment(player, weaponSet.Gadget, weaponSet.InventorySlot);
    }
    mod.ForceSwitchInventory(player, weaponSet.InventorySlot);
}

function GetGunMasterPlayer(eventPlayer: mod.Player): GunMasterPlayer | undefined {
    return GunMasterPlayers.find((s) => mod.Equals(s.ModPlayer, eventPlayer));
}

function UpdateScoreboard(ggPlayer: GunMasterPlayer){
    mod.SetScoreboardPlayerValues(ggPlayer.ModPlayer, ggPlayer.Level, ggPlayer.TotalKills, ggPlayer.TotalDeaths);
}

function AiDeployed(ggPlayer: GunMasterPlayer){
    if (GameEnded){
        mod.UndeployPlayer(ggPlayer.ModPlayer);
    }
}

function HumanDeployed(ggPlayer: GunMasterPlayer){
    DisplayGunMasterLevelHud(ggPlayer);
}

function HideGameEndScreen(){
    GunMasterPlayers.forEach(player => {
        if (!player.IsAi){
            const wnContainerId = "ID_CNT_WIN" + player.ID;
            const container = mod.FindUIWidgetWithName(wnContainerId);
            mod.DeleteUIWidget(container);
        }
    });
}

function DisplayGameEndScreen(){
    const containerPos = vec2(0, -100);
    const containerSize = vec2(800, 500);

    const sortedPlayers = GunMasterPlayers.sort((a, b) => {
        if (b.Level !== a.Level)
            return b.Level - a.Level;
        return b.CurrentLevelKills - a.CurrentLevelKills;
    });

    const firstPlayer = sortedPlayers[0];    
    const bgFirstPos = vec2(0, 10);
    const bgFirstSize = vec2(300, 300);
    const firstPlayerWeaponSet = CurrentGunMasterSet.WeaponSets[CurrentGunMasterSet.WeaponSets.length - 1];

    const secondPlayer = sortedPlayers[1];
    const bgSecondPos = vec2(-260, 60);
    const bgSecondSize = vec2(200, 200);
    const secondPlayerWeaponSet = CurrentGunMasterSet.WeaponSets[secondPlayer.Level];

    const thirdPlayer = sortedPlayers[2];
    const bgThirdPos = vec2(260, 60);
    const bgThirdSize = vec2(200, 200);
    const thirdPlayerWeaponSet = CurrentGunMasterSet.WeaponSets[thirdPlayer.Level];

    GunMasterPlayers.forEach(player => {
        if (!player.IsAi){
            const ID_CNT_HUD = "ID_CNT_HUD" + player.ID;
            const playerWeaponContainer = mod.FindUIWidgetWithName(ID_CNT_HUD);
            if (playerWeaponContainer){
                mod.DeleteUIWidget(playerWeaponContainer);
            }
            
            const wnContainerId = "ID_CNT_WIN" + player.ID;
            mod.AddUIContainer(wnContainerId, containerPos.ToMod(), containerSize.ToMod(), mod.UIAnchor.Center, player.ModPlayer);
            const container = mod.FindUIWidgetWithName(wnContainerId);
            mod.SetUIWidgetBgAlpha(container, 0);

            CreatePlaceContainer(firstPlayer, firstPlayerWeaponSet, mod.stringkeys.ui.first, CurrentGunMasterSet.WeaponSets.length - 1, bgFirstPos, bgFirstSize, container, player);
            CreatePlaceContainer(secondPlayer, secondPlayerWeaponSet, mod.stringkeys.ui.second, secondPlayer.Level, bgSecondPos, bgSecondSize, container, player);
            CreatePlaceContainer(thirdPlayer, thirdPlayerWeaponSet, mod.stringkeys.ui.third, thirdPlayer.Level, bgThirdPos, bgThirdSize, container, player);
        }
    });

}

function CreatePlaceContainer(ggPlayer: GunMasterPlayer, weaponSet: WeaponLevelSet, placeMsgString: string, achievedLevel: number, pos: Vector, size: Vector, parent: mod.UIWidget, owner: GunMasterPlayer){

    const bgPlaceId = "ID_CNT_" + placeMsgString + owner.ID;
    mod.AddUIContainer(bgPlaceId, pos.ToMod(), size.ToMod(), mod.UIAnchor.Center, parent, true, 12, Color.FromHex("#36393C").ToMod(), .9, mod.UIBgFill.Blur, owner.ModPlayer);
    const bgPlace = mod.FindUIWidgetWithName(bgPlaceId);
    owner.QueuedAnimations.push(
        new QueuedAnimation(
            AnimationProperty.BgAlpha, 
            bgPlaceId, 0, .9, 3,
            Easing.SinOut
        )
    );
    
    const imageSize = size.Multiply(0.6);
    const imagePos = vec2(0, 6);
    const weaponImgName = `ID_WEAPON_` + placeMsgString + owner.ID;
    if (weaponSet.Weapon) {
        if (weaponSet.WeaponPack)
            mod.AddUIWeaponImage(weaponImgName, imagePos.ToMod(), imageSize.ToMod(), mod.UIAnchor.Center, weaponSet.Weapon, bgPlace, weaponSet.WeaponPack, owner.ModPlayer);
        else
            mod.AddUIWeaponImage(weaponImgName, imagePos.ToMod(), imageSize.ToMod(), mod.UIAnchor.Center, weaponSet.Weapon, bgPlace, owner.ModPlayer);
    } else if (weaponSet.Gadget == mod.Gadgets.Melee_Combat_Knife) { //Normal Melee Knifes broken
        mod.AddUIGadgetImage(weaponImgName, imagePos.ToMod(), imageSize.ToMod(), mod.UIAnchor.Center, mod.Gadgets.Throwable_Throwing_Knife, bgPlace, owner.ModPlayer);
    } else if (weaponSet.Gadget){
        mod.AddUIGadgetImage(weaponImgName, imagePos.ToMod(), imageSize.ToMod(), mod.UIAnchor.Center, weaponSet.Gadget, bgPlace, owner.ModPlayer);
    }
    owner.QueuedAnimations.push(
        new QueuedAnimation(
            AnimationProperty.Position, 
            weaponImgName, imagePos, vec2(0, 0), 1,
            Easing.Linear
        )
    );

    const txtPlacementId = "ID_TXT_PLACEMENT_" + placeMsgString + owner.ID;
    const txtPlacementPos = vec2(0, -12);
    const txtPlacementSize = vec2(size.X, 52);

    mod.AddUIText(txtPlacementId, txtPlacementPos.ToMod(), txtPlacementSize.ToMod(), mod.UIAnchor.TopCenter, bgPlace, true, 2, Color.FromHex("#080B0B").ToMod(), 0, mod.UIBgFill.Solid, mod.Message(placeMsgString, achievedLevel), 48, Color.FromHex("#D5EBF9").ToMod(), 0, mod.UIAnchor.Center, owner.ModPlayer);

    owner.QueuedAnimations.push(
        new QueuedAnimation(
            AnimationProperty.BgAlpha, 
            txtPlacementId, 0, .9, 4,
            Easing.SinOut
        )
    );
    owner.QueuedAnimations.push(
        new QueuedAnimation(
            AnimationProperty.TextAlpha, 
            txtPlacementId, 0, 1, 4,
            Easing.SinOut
        )
    );

    const txtPlayerNameId = "ID_TXT_PLAYER_" + placeMsgString + owner.ID;
    const txtPlayerNamePos = vec2(0, -12);
    const txtPlayerNameSize = vec2(size.X, 40);

    mod.AddUIText(txtPlayerNameId, txtPlayerNamePos.ToMod(), txtPlayerNameSize.ToMod(), mod.UIAnchor.BottomCenter, bgPlace, true, 2, Color.FromHex("#080B0B").ToMod(), 0, mod.UIBgFill.Solid, mod.Message(mod.stringkeys.direct, ggPlayer.ModPlayer), 24, Color.FromHex("#D5EBF9").ToMod(), 0, mod.UIAnchor.Center, owner.ModPlayer);

    owner.QueuedAnimations.push(
        new QueuedAnimation(
            AnimationProperty.BgAlpha, 
            txtPlayerNameId, 0, .9, 2,
            Easing.SinOut
        )
    );
    owner.QueuedAnimations.push(
        new QueuedAnimation(
            AnimationProperty.TextAlpha, 
            txtPlayerNameId, 0, 1, 2,
            Easing.SinOut
        )
    );    
}

function DisplayGunMasterLevelHud(ggPlayer: GunMasterPlayer) {
    const btnWidth = 48;
    const btnHeight = 48;
    const btnPadding = 8;
    const btnSpacing = 2;
    const killIndicatorHeight = 6;
    const barHeight = (btnPadding * 2) + btnHeight + btnSpacing + killIndicatorHeight;
    const btnSize = vec2(btnWidth, btnHeight);
    const imageSize = btnSize.Multiply(0.7);
    const borderSize = vec2(btnWidth, btnHeight);
    const barWidth = CurrentGunMasterSet.WeaponSets.length * (btnWidth + btnPadding) + btnPadding;
    
    const currentWeaponIndicatorId = `ID_CURRENT` + ggPlayer.ID;

    const ID_CNT_HUD = "ID_CNT_HUD" + ggPlayer.ID;

    let container = mod.FindUIWidgetWithName(ID_CNT_HUD);
    if (!container){
        mod.AddUIContainer(ID_CNT_HUD, vec2(0, 0).ToMod(), vec2(barWidth, barHeight).ToMod(), mod.UIAnchor.TopCenter, ggPlayer.ModPlayer);
        container = mod.FindUIWidgetWithName(ID_CNT_HUD);
        mod.SetUIWidgetBgColor(container, Color.FromHex("#080B0B").ToMod());
        mod.SetUIWidgetBgAlpha(container, .9);
        mod.SetUIWidgetBgFill(container, mod.UIBgFill.Blur);
    }

    for (let levelIndex = 0; levelIndex < CurrentGunMasterSet.WeaponSets.length; levelIndex++) {
        const weaponLevelSet = CurrentGunMasterSet.WeaponSets[levelIndex];

        const btnPosX = btnPadding + (levelIndex * (btnWidth + btnPadding));        

        const weaponBgId = `ID_WEAPON_BG_${levelIndex}_` + ggPlayer.ID;
        const weaponBgVisible = ggPlayer.Level >= levelIndex;
        const weaponBgAlpha = ggPlayer.Level >= levelIndex ? .8 : .0;
        const weaponBgColor = ggPlayer.Level == levelIndex ?  Color.FromHex("#D5EBF9").ToMod() : Color.FromHex("#36393C").ToMod();
        const weaponBg = mod.FindUIWidgetWithName(weaponBgId);
        if (!weaponBg){
            mod.AddUIContainer(weaponBgId, vec2(btnPosX, btnPadding).ToMod(), borderSize.ToMod(), mod.UIAnchor.TopLeft, container, weaponBgVisible, 0, weaponBgColor, weaponBgAlpha, mod.UIBgFill.Solid, ggPlayer.ModPlayer);
        } else {
            mod.SetUIWidgetVisible(weaponBg, weaponBgVisible)
            mod.SetUIWidgetBgAlpha(weaponBg, weaponBgAlpha);
            mod.SetUIWidgetBgColor(weaponBg, weaponBgColor);
        }

        const imagePos = vec2(btnPosX + ((btnSize.X - imageSize.X) / 2), btnPadding + ((btnSize.Y - imageSize.Y) / 2));

        const widgetName = `ID_WEAPON_${levelIndex}` + ggPlayer.ID;
        const widget = mod.FindUIWidgetWithName(widgetName);
        if (!widget){
            if (weaponLevelSet.Weapon) {
                if (weaponLevelSet.WeaponPack)
                    mod.AddUIWeaponImage(widgetName, imagePos.ToMod(), imageSize.ToMod(), mod.UIAnchor.TopLeft, weaponLevelSet.Weapon, container, weaponLevelSet.WeaponPack, ggPlayer.ModPlayer);
                else
                    mod.AddUIWeaponImage(widgetName, imagePos.ToMod(), imageSize.ToMod(), mod.UIAnchor.TopLeft, weaponLevelSet.Weapon, container, ggPlayer.ModPlayer);
            } else if (weaponLevelSet.Gadget == mod.Gadgets.Melee_Combat_Knife) { //Normal Melee Knifes broken
                mod.AddUIGadgetImage(widgetName, imagePos.ToMod(), imageSize.ToMod(), mod.UIAnchor.TopLeft, mod.Gadgets.Throwable_Throwing_Knife, container, ggPlayer.ModPlayer);
            } else if (weaponLevelSet.Gadget){
                mod.AddUIGadgetImage(widgetName, imagePos.ToMod(), imageSize.ToMod(), mod.UIAnchor.TopLeft, weaponLevelSet.Gadget, container, ggPlayer.ModPlayer);
            }
        }
        
        const weaponFgId = `ID_WEAPON_FG_${levelIndex}_` + ggPlayer.ID;
        const weaponFgVisible = ggPlayer.Level < levelIndex;
        const weaponFgAlpha = ggPlayer.Level < levelIndex ? .8 : 0;
        const weaponFg = mod.FindUIWidgetWithName(weaponFgId);
        if (!weaponFg){
            mod.AddUIContainer(weaponFgId, vec2(btnPosX, btnPadding).ToMod(), borderSize.ToMod(), mod.UIAnchor.TopLeft, container, weaponFgVisible, 0, Color.FromHex("#36393C").ToMod(), weaponFgAlpha, mod.UIBgFill.Solid, ggPlayer.ModPlayer);
        } else {
            mod.SetUIWidgetVisible(weaponFg, weaponFgVisible)
            mod.SetUIWidgetBgAlpha(weaponFg, weaponFgAlpha);
        }

        const currentLevelPlayers = GunMasterPlayers.filter((s) => s.Level == levelIndex).length;
        const weaponPlayerCountId = `ID_WEAPON_PC_${levelIndex}_` + ggPlayer.ID;
        let weaponPlayerCount = mod.FindUIWidgetWithName(weaponPlayerCountId);
        if (!weaponPlayerCount){
            mod.AddUIText(weaponPlayerCountId, vec2(btnPosX, btnPadding).ToMod(), vec2(16, 16).ToMod(), mod.UIAnchor.TopLeft, container, currentLevelPlayers > 0, 0, Color.FromHex("#FFFFFF").ToMod(), 0, mod.UIBgFill.Solid, mod.Message(mod.stringkeys.ui.plCount, currentLevelPlayers), 16, Color.FromHex("#FFFF00").ToMod(), 1, mod.UIAnchor.Center);
        }

        for (let killIndex = 0; killIndex < weaponLevelSet.KillsNeeded; killIndex++) {
            const killIndicatorId = `ID_KILLINDICATOR_${levelIndex}_${killIndex}_` + ggPlayer.ID;

            let displayAsKill = false;
            if (ggPlayer.Level > levelIndex){
                displayAsKill = true;
            } else if (ggPlayer.Level == levelIndex) {
                displayAsKill = ggPlayer.CurrentLevelKills > killIndex;
            }
            
            const prevState = ggPlayer.KillIndicatorStates.get(killIndicatorId);
            ggPlayer.KillIndicatorStates.set(killIndicatorId, displayAsKill);

            const indicatorAlpha = displayAsKill ? 1 : .8;

            const indicatorColor = displayAsKill
                ? Color.FromHex("#D5EBF9")
                : Color.FromHex("#36393C");

            const killIndicator = mod.FindUIWidgetWithName(killIndicatorId);
            if (!killIndicator) {
                let width = btnWidth;
                let killIndicatorPosX = btnPosX;

                if (weaponLevelSet.KillsNeeded > 1) {
                    const gap = 3;
                    const count = weaponLevelSet.KillsNeeded;
                    const totalGaps = (count - 1) * gap;

                    width = (btnWidth - totalGaps) / count;
                    killIndicatorPosX = btnPosX + (killIndex * (width + gap));
                }
                const indicatorY = btnPadding + btnHeight + btnSpacing;
                mod.AddUIContainer(killIndicatorId, vec2(killIndicatorPosX, indicatorY).ToMod(), vec2(width, killIndicatorHeight).ToMod(), mod.UIAnchor.TopLeft, container, true, 0, indicatorColor.ToMod(), indicatorAlpha, mod.UIBgFill.Solid, ggPlayer.ModPlayer);
            } else {
                if (prevState !== undefined && prevState !== displayAsKill) {
                    const fromAlpha = prevState ? 1 : .8;
                    const fromColor = prevState
                        ? Color.FromHex("#D5EBF9")
                        : Color.FromHex("#36393C");
                    ggPlayer.QueuedAnimations.push(
                        new QueuedAnimation(
                            AnimationProperty.BgAlpha, 
                            killIndicatorId, 
                            fromAlpha, 
                            indicatorAlpha, 
                            0.3, 
                            Easing.SinOut
                        )
                    );
                    ggPlayer.QueuedAnimations.push(
                        new QueuedAnimation(
                            AnimationProperty.BgColor,
                            killIndicatorId,
                            fromColor,
                            indicatorColor,
                            0.3,
                            Easing.SinOut
                        )
                    );
                } else {
                    mod.SetUIWidgetBgColor(killIndicator, indicatorColor.ToMod());
                    mod.SetUIWidgetBgAlpha(killIndicator, indicatorAlpha);
                }
            }
        }

        if (ggPlayer.Level == levelIndex){
            if (ggPlayer.IndicatorLevel != ggPlayer.Level){
                ggPlayer.IndicatorLevel = ggPlayer.Level;
                ggPlayer.QueuedAnimations.push(new QueuedAnimation(
                    AnimationProperty.Position,
                    currentWeaponIndicatorId,
                    vec2(ggPlayer.LastIndicatorPosX, btnPadding),
                    vec2(btnPosX, btnPadding),
                    .2,
                    Easing.SinOut)
                );
                ggPlayer.LastIndicatorPosX = btnPosX;
            }
        }
    }
    
    const currentWeaponIndicator = mod.FindUIWidgetWithName(currentWeaponIndicatorId);
    if (!currentWeaponIndicator) {
        mod.AddUIContainer(currentWeaponIndicatorId, vec2(btnPadding, btnPadding).ToMod(), borderSize.ToMod(), mod.UIAnchor.TopLeft, container, true, 0, Color.FromHex("#D5EBF9").ToMod(), 1, mod.UIBgFill.OutlineThin, ggPlayer.ModPlayer);
    }
}

//#endregion