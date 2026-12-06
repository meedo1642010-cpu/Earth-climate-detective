/**
 * Earth Climate Detective - Visual Climate Simulator (Farm & Polar Cryosphere)
 * Dual interactive eco-simulation sandbox:
 * 1. Temperate Agricultural Farm: High-accuracy physiological plant growth,
 *    VPD transpiration, GDD, stem elongation, and crop phenology stages.
 * 2. Polar Cryosphere Station: Glacial ice shelf calving, albedo feedback,
 *    katabatic blizzards, permafrost thaw methane, and arctic marine wildlife.
 *
 * Fully reactive on any user adjustment, with real-time AI predictions from
 * Gemini 3.8 Flash and procedural environmental sound synthesis.
 */

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  X,
  Sparkles,
  Thermometer,
  Droplets,
  Wind,
  Flame,
  Sun,
  Cloud,
  CloudRain,
  Snowflake,
  Sprout,
  Activity,
  RotateCcw,
  Zap,
  Info,
  CheckCircle2,
  Volume2,
  VolumeX,
  Eye,
  Camera,
  Trees,
  Mountain,
  TrendingUp,
  Waves,
  Globe,
  Calendar,
  MapPin,
  RefreshCw,
} from 'lucide-react';
import { soundFx } from '../utils/audioSynth';
import { ActiveInspectorItem, DataBranch } from '../types/climate';
import { MONTH_SHORT } from '../data/countriesData';
import { resolveLocationClimateSnapshot } from '../utils/locationClimateResolver';
import { FarmAnomalyParticleOverlay, ParticleOverlayMode } from './FarmAnomalyParticleOverlay';

// What this does: Lists the two virtual world modes the simulator can display (Farm or Polar).
// On the website: Switches the entire scene, sliders, and AI report between a crop farm and a melting glacier.
// Used as: A TypeScript union type for the environment state.
export type SimulatorEnvironment = 'farm' | 'polar';

// What this does: Lists the four camera/sensor visual filters users can click above the simulation picture.
// On the website: Changes how the sky and canvas look (Daylight, Thermal IR, VPD Vapor, or Night).
// Used as: A TypeScript union type for the canvas viewing mode.
export type ViewMode = 'natural' | 'thermal' | 'moisture' | 'night';

// What this does: Defines the inputs passed into the Visual Climate Simulator popup.
// On the website: Opens the simulator pre-loaded with either Farm or Polar mode and optional starting weather.
// Used as: The TypeScript props contract for VisualFarmSimulatorModal.
export interface VisualFarmSimulatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialEnvironment?: SimulatorEnvironment;
  initialTemp?: number;
  initialHumidity?: number;
  initialWind?: number;
  selectedLocation?: ActiveInspectorItem | null;
  selectedYear?: number;
  selectedMonth?: number;
  isAiPrediction?: boolean;
  activeDataBranch?: DataBranch;
  onYearChange?: (year: number) => void;
  onMonthChange?: (month: number) => void;
  onOpenCountrySearch?: () => void;
}

// What this does: Describes the full plant-growth and fire/drought prediction object returned for Farm mode.
// On the website: Powers the Farm condition badge, growth stats, advice list, and AI story card.
// Used as: The TypeScript response interface for farm AI predictions.
export interface FarmPredictionData {
  condition: 'thriving' | 'drought' | 'wildfire' | 'frost' | 'flooded' | 'wind_damage';
  healthScore: number;
  title: string;
  summary: string;
  plainEnglishStory: string;
  vpdKPa: number;
  stomataStatus: string;
  soilCondition: 'fertile_moist' | 'cracked_arid' | 'charred_ash' | 'frozen_permafrost' | 'waterlogged_mud';
  fireRiskLevel: 'none' | 'low' | 'moderate' | 'high' | 'extreme_firestorm';
  cropYieldImpact: string;
  farmerAdvice: string[];
  scientificTelemetry: {
    saturationVaporPressureKPa: number;
    actualVaporPressureKPa: number;
    windPowerDensityWm2: number;
    lodgingRiskPercent: number;
    transpirationStressIndex: number;
    fireSpreadSpeedMMin: number;
    dailyGrowthCm?: number;
    gddDaily?: number;
    plantHeightMultiplier?: number;
    stomatalConductanceMmol?: number;
    canopyTemperatureC?: number;
    biomassYieldPercent?: number;
    phenologyStage?: string;
  };
  visualState: {
    skyTheme: 'clear_sunny' | 'golden_hour' | 'smoky_fire' | 'hazy_arid' | 'stormy_dark' | 'frozen_gray';
    cropColor: string;
    leafWiltDeg: number;
    windDeflectionDeg: number;
    fireIntensity: number;
    particleType: 'pollinators' | 'gentle_dust' | 'embers' | 'flying_debris' | 'rain' | 'snow' | 'none';
    plantHeightMultiplier?: number;
  };
  aiModelUsed: string;
}

// What this does: Describes the full ice, albedo, and permafrost prediction object returned for Polar mode.
// On the website: Powers the Polar condition badge, calving risk, methane flux, and research advice card.
// Used as: The TypeScript response interface for polar AI predictions.
export interface PolarPredictionData {
  condition: 'deep_freeze' | 'stable_ice' | 'ice_calving' | 'blizzard_storm' | 'tundra_thaw' | 'polar_heatwave';
  healthScore: number;
  title: string;
  summary: string;
  plainEnglishStory: string;
  albedo: number;
  windChillC: number;
  meltRateCmMonth: number;
  permafrostThawCm: number;
  methaneFluxMgDay: number;
  seaIceAnomalyPercent: number;
  calvingRiskPercent: number;
  wildlifeStatus: string;
  wildlifeImpact?: string;
  iceState: 'thick_polar_pack' | 'stable_shelf' | 'calving_shatter' | 'slumped_thaw' | 'open_dark_sea';
  skyTheme: 'aurora_borealis' | 'midnight_sun' | 'blizzard_whiteout' | 'arctic_twilight' | 'overcast_drip';
  researchAdvice: string[];
  aiModelUsed: string;
}

// ==========================================
// CONFIGURATIONS FOR FARM & POLAR PLACES
// ==========================================

export type FarmCropId = 'Apple Trees' | 'Wheat' | 'Corn' | 'Grapes';

// What this does: Lists the four selectable agricultural crops with their real botanical temperature & growth thresholds.
// On the website: Appears as clickable crop buttons (Apple Trees, Wheat, Corn, Grapes) in the Farm control panel.
// Used as: Configuration data for crop-specific GDD math, physiological stress thresholds, and visual SVG anatomy.
const CROP_OPTIONS: Array<{
  id: FarmCropId;
  label: string;
  scientificName: string;
  icon: string;
  baseT: number;
  optT: number;
  maxT: number;
  maxGrowthRateCm: number;
  droughtVpdThreshold: number;
  humidityRotThreshold: number;
  windDamageThreshold: number;
}> = [
  {
    id: 'Apple Trees',
    label: 'Apple Trees',
    scientificName: 'Malus domestica',
    icon: '🍎',
    baseT: 7,
    optT: 21,
    maxT: 35,
    maxGrowthRateCm: 2.2,
    droughtVpdThreshold: 2.3,
    humidityRotThreshold: 88,
    windDamageThreshold: 17,
  },
  {
    id: 'Wheat',
    label: 'Wheat',
    scientificName: 'Triticum aestivum',
    icon: '🌾',
    baseT: 0,
    optT: 21,
    maxT: 33,
    maxGrowthRateCm: 3.8,
    droughtVpdThreshold: 2.2,
    humidityRotThreshold: 89,
    windDamageThreshold: 18,
  },
  {
    id: 'Corn',
    label: 'Corn',
    scientificName: 'Zea mays',
    icon: '🌽',
    baseT: 10,
    optT: 28,
    maxT: 40,
    maxGrowthRateCm: 5.8,
    droughtVpdThreshold: 2.1,
    humidityRotThreshold: 92,
    windDamageThreshold: 20,
  },
  {
    id: 'Grapes',
    label: 'Grapes',
    scientificName: 'Vitis vinifera',
    icon: '🍇',
    baseT: 10,
    optT: 25,
    maxT: 38,
    maxGrowthRateCm: 2.9,
    droughtVpdThreshold: 2.7,
    humidityRotThreshold: 85,
    windDamageThreshold: 22,
  },
];

// What this does: Lists the four polar regions users can study in Polar mode.
// On the website: Appears as clickable biome buttons (Sea Ice, Glacial Shelf, Permafrost, Marine Wildlife).
// Used as: Configuration options passed to the polar prediction engine.
const POLAR_BIOME_OPTIONS = [
  { id: 'arctic-sea-ice', label: 'Arctic Ocean Sea Ice Pack', icon: '🧊', focus: 'Albedo & Ice Thickness' },
  { id: 'antarctic-shelf', label: 'Antarctic Glacial Ice Shelf', icon: '🏔️', focus: 'Calving & Crevasses' },
  { id: 'permafrost-tundra', label: 'Permafrost Tundra & Methane', icon: '🌿', focus: 'Thermokarst Thaw' },
  { id: 'polar-wildlife', label: 'Marine Wildlife Sanctuary', icon: '🦭', focus: 'Seals & Polar Bears' },
];

// What this does: Stores one-click weather presets for Farm mode (like Bumper Growth, Wildfire, Drought, and Frost).
// On the website: Renders the "Interactive Agricultural Presets" buttons below the farm picture.
// Used as: Quick-test presets that jump the weather sliders to dramatic scenarios.
const FARM_PRESETS = [
  {
    name: '🌿 Bumper Peak Growth',
    desc: 'Goldilocks range: 22°C, 65% RH, 3.5 m/s breeze fosters peak photosynthesis',
    temp: 22,
    hum: 65,
    wind: 3.5,
    tag: 'Bumper Crop',
    tagColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  },
  {
    name: '🔥 Catastrophic Wildfire',
    desc: 'Red Flag inferno: 46°C, 10% RH, 22 m/s dry gales scorch crops & ash soil',
    temp: 46,
    hum: 10,
    wind: 22,
    tag: 'Firestorm',
    tagColor: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  },
  {
    name: '🏜️ Severe Evaporative Drought',
    desc: 'Desiccating thirst: 39°C, 12% RH, 7 m/s cracks topsoil & rolls leaves',
    temp: 39,
    hum: 12,
    wind: 7,
    tag: 'Stunted Wilt',
    tagColor: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  },
  {
    name: '❄️ Sub-Zero Polar Frost',
    desc: 'Cellular freeze: -6°C, 62% RH, 12 m/s freezes soil crust & blossoms',
    temp: -6,
    hum: 62,
    wind: 12,
    tag: 'Frost Shock',
    tagColor: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
  },
  {
    name: '🌊 Monsoon Waterlogging',
    desc: 'Saturated clouds & mud: 26°C, 96% RH, 15 m/s rain triggers root rot & mold',
    temp: 26,
    hum: 96,
    wind: 15,
    tag: 'Root Hypoxia',
    tagColor: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40',
  },
  {
    name: '💨 Violent Windthrow Gale',
    desc: 'Mechanical lodging: 19°C, 70% RH, 32 m/s severe gale bends stalks & drops fruit',
    temp: 19,
    hum: 70,
    wind: 32,
    tag: 'Stem Lodging',
    tagColor: 'bg-teal-500/20 text-teal-300 border-teal-500/40',
  },
];

// What this does: Stores one-click extreme weather presets for Polar mode (like Deep Glaciation, Ice Calving, and Arctic Heatwave).
// On the website: Renders the "Interactive Cryospheric Presets" buttons below the polar picture.
// Used as: Quick-test presets for exploring polar climate tipping points.
const POLAR_PRESETS = [
  {
    name: '🧊 Deep Polar Glaciation',
    desc: 'Pristine cryosphere: -28°C, 65% RH, 4 m/s wind. High albedo (0.85)',
    temp: -28,
    hum: 65,
    wind: 4,
    tag: 'High Albedo',
    tagColor: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
  },
  {
    name: '💥 Catastrophic Ice Calving',
    desc: 'Glacial shatter: +4°C warmth, 75% RH, 12 m/s winds crash icebergs into sea',
    temp: 4,
    hum: 75,
    wind: 12,
    tag: 'Calving Surge',
    tagColor: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  },
  {
    name: '🌪️ Howling Katabatic Blizzard',
    desc: 'Whiteout gale: -16°C, 92% RH, 38 m/s wind chill drops to -34°C',
    temp: -16,
    hum: 92,
    wind: 38,
    tag: 'Whiteout',
    tagColor: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40',
  },
  {
    name: '🔥 Severe Arctic Heatwave',
    desc: 'Albedo flip: +11°C, 45% RH, 8 m/s. Dark ocean absorbs 90%+ solar heat',
    temp: 11,
    hum: 45,
    wind: 8,
    tag: 'Albedo Collapse',
    tagColor: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  },
  {
    name: '🌿 Permafrost Methane Thaw',
    desc: 'Thermokarst sinkholes: +6°C, 80% RH. Microbial decay vents methane gas',
    temp: 6,
    hum: 80,
    wind: 5,
    tag: 'CH4 Venting',
    tagColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  },
];

// What this does: Creates and controls the interactive Visual Farm & Polar Cryosphere simulator popup.
// On the website: Displays a live animated SVG landscape that reacts to temperature, humidity, wind, and AI predictions.
// Used as: The sandbox climate simulator modal opened from the Explore / Visual Places menu.
export const VisualFarmSimulatorModal: React.FC<VisualFarmSimulatorModalProps> = ({
  isOpen,
  onClose,
  initialEnvironment = 'farm',
  initialTemp,
  initialHumidity,
  initialWind,
  selectedLocation = null,
  selectedYear = 2026,
  selectedMonth = 11,
  isAiPrediction = false,
  activeDataBranch = 'temperature',
  onYearChange,
  onMonthChange,
  onOpenCountrySearch,
}) => {
  // Active Environment Switcher: 'farm' vs 'polar'
  const [environment, setEnvironment] = useState<SimulatorEnvironment>(initialEnvironment);

  // Resolve exact climate & anomaly telemetry for the selected 3D Globe location, year, and month
  const globeSnapshot = useMemo(
    () => resolveLocationClimateSnapshot(selectedLocation, selectedYear, selectedMonth, activeDataBranch),
    [selectedLocation, selectedYear, selectedMonth, activeDataBranch]
  );

  // Track whether sliders are locked/synced to the 3D Globe place + year vs manually overridden
  const [isSyncedToGlobe, setIsSyncedToGlobe] = useState<boolean>(true);
  const [particleOverlayMode, setParticleOverlayMode] = useState<ParticleOverlayMode>('auto');
  const lastPlaceIdRef = useRef<string | null>(null);

  // Sync simulator environment & microclimate whenever modal opens or 3D globe place/year/month changes
  useEffect(() => {
    if (!isOpen) return;
    setEnvironment(initialEnvironment);

    const hasExplicitOverrides =
      initialTemp !== undefined || initialHumidity !== undefined || initialWind !== undefined;

    if (hasExplicitOverrides) {
      setTemperature(initialTemp ?? globeSnapshot.temperatureC);
      setHumidity(initialHumidity ?? globeSnapshot.humidityPct);
      setWindSpeed(initialWind ?? globeSnapshot.windSpeedMs);
      setIsSyncedToGlobe(false);
    } else if (initialEnvironment === 'polar' && !globeSnapshot.isGlobeConnected) {
      setTemperature(-18);
      setHumidity(65);
      setWindSpeed(5.5);
      setIsSyncedToGlobe(false);
    } else {
      setTemperature(globeSnapshot.temperatureC);
      setHumidity(globeSnapshot.humidityPct);
      setWindSpeed(globeSnapshot.windSpeedMs);
      setIsSyncedToGlobe(true);
      if (lastPlaceIdRef.current !== globeSnapshot.placeId) {
        setCropType(globeSnapshot.recommendedCrop);
        lastPlaceIdRef.current = globeSnapshot.placeId;
      }
    }
  }, [isOpen, initialEnvironment, initialTemp, initialHumidity, initialWind]);

  // Continuously follow 3D Globe Year/Month/Location updates while synced
  useEffect(() => {
    if (!isOpen || !isSyncedToGlobe) return;
    if (environment === 'polar' && !globeSnapshot.isGlobeConnected) return;
    setTemperature(globeSnapshot.temperatureC);
    setHumidity(globeSnapshot.humidityPct);
    setWindSpeed(globeSnapshot.windSpeedMs);
    if (lastPlaceIdRef.current !== globeSnapshot.placeId) {
      setCropType(globeSnapshot.recommendedCrop);
      lastPlaceIdRef.current = globeSnapshot.placeId;
    }
  }, [isOpen, isSyncedToGlobe, environment, globeSnapshot]);

  // Shared Weather Controls
  const [temperature, setTemperature] = useState<number>(initialTemp ?? globeSnapshot.temperatureC);
  const [humidity, setHumidity] = useState<number>(initialHumidity ?? globeSnapshot.humidityPct);
  const [windSpeed, setWindSpeed] = useState<number>(initialWind ?? globeSnapshot.windSpeedMs);
  const [viewMode, setViewMode] = useState<ViewMode>('natural');

  // Farm Specific State
  const [cropType, setCropType] = useState<FarmCropId>(globeSnapshot.recommendedCrop || 'Wheat');
  const [shelterbeltActive, setShelterbeltActive] = useState<boolean>(false);
  const [irrigationActive, setIrrigationActive] = useState<boolean>(false);
  const [growthBoosterActive, setGrowthBoosterActive] = useState<boolean>(false);
  const [manualGrowthStage, setManualGrowthStage] = useState<number>(3); // 1: Seedling, 2: Vegetative, 3: Flowering/Fill, 4: Mature Harvest
  const [farmPrediction, setFarmPrediction] = useState<FarmPredictionData | null>(null);

  // Polar Specific State
  const [polarBiome, setPolarBiome] = useState<string>('arctic-sea-ice');
  const [albedoBoosterActive, setAlbedoBoosterActive] = useState<boolean>(false);
  const [thermosyphonActive, setThermosyphonActive] = useState<boolean>(false);
  const [polarPrediction, setPolarPrediction] = useState<PolarPredictionData | null>(null);

  // General Controls
  const [soundMuted, setSoundMuted] = useState<boolean>(false);
  const [isLoadingAi, setIsLoadingAi] = useState<boolean>(false);

  // Animation frame loop
  const [animTime, setAnimTime] = useState<number>(0);
  const [windmillAngle, setWindmillAngle] = useState<number>(0);
  const requestRef = useRef<number>(0);
  const lastSoundTriggerRef = useRef<number>(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const clientPredictionCache = useRef<Map<string, any>>(new Map());

  // Effective wind calculation
  const effectiveWind = environment === 'farm' && shelterbeltActive ? Math.max(0.5, windSpeed * 0.48) : windSpeed;

  // What this does: Runs a smooth browser animation loop (~60fps) that keeps clouds, waves, wind blades, snow, and animals moving.
  // On the website: Powers the continuous motion of the farm windmill, blowing crops, drifting clouds, polar bears, seals, and calving icebergs.
  // Used as: A requestAnimationFrame loop driving animTime and windmillAngle.
  useEffect(() => {
    let lastTime = performance.now();
    const animate = (time: number) => {
      const deltaSec = (time - lastTime) / 1000;
      lastTime = time;

      const activeWind = environment === 'polar' ? windSpeed : effectiveWind;
      setAnimTime((prev) => prev + deltaSec * 1000);
      setWindmillAngle((prev) => (prev + Math.max(0.8, activeWind) * 26 * deltaSec) % 360);

      requestRef.current = requestAnimationFrame(animate);
    };

    requestRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(requestRef.current);
  }, [effectiveWind, windSpeed, environment]);

  // What this does: Calculates crop physics, soil hydrology, and cloud cover locally right away using crop-specific thresholds.
  // On the website: Makes the farm drawing (soil cracks/puddles/frost, crop anatomy & stress, clouds) react instantly to slider drags.
  // Used as: A memoized real-time farm science model and fallback.
  const localFarmTelemetry = useMemo(() => {
    const T = temperature;
    const RH = humidity;
    const W = effectiveWind;

    const es = 0.61078 * Math.exp((17.27 * T) / (T + 237.3));
    const ea = es * (RH / 100);
    const vpd = Math.max(0, es - ea);
    const wpd = Math.round(0.5 * 1.225 * Math.pow(Math.max(0.2, W), 3));

    const cropObj = CROP_OPTIONS.find((c) => c.id === cropType) || CROP_OPTIONS[1];

    let condition: 'thriving' | 'drought' | 'wildfire' | 'frost' | 'flooded' | 'wind_damage';
    if (T <= 0) {
      condition = 'frost';
    } else if ((T >= 35 && RH <= 25 && W >= 8) || (T >= 42 && RH <= 30)) {
      condition = 'wildfire';
    } else if ((vpd >= cropObj.droughtVpdThreshold && T >= 28) || (RH <= 20 && T >= 26)) {
      condition = 'drought';
    } else if (W >= cropObj.windDamageThreshold) {
      condition = 'wind_damage';
    } else if (RH >= cropObj.humidityRotThreshold && T >= 18) {
      condition = 'flooded';
    } else {
      condition = 'thriving';
    }

    const gdd = Math.max(0, Number((T - cropObj.baseT).toFixed(1)));

    // Physiological Growth Rate & Visual Plant Elongation
    let growthRateCm = 0;
    let plantScale = 1.0;
    let phenology = 'Vegetative Elongation';
    let cropStressNote = 'Optimal Turgor & Rubisco Carbon Assimilation';

    if (condition === 'thriving') {
      const tempFactor = Math.max(0.25, 1.0 - Math.pow((T - cropObj.optT) / (cropObj.maxT - cropObj.baseT), 2));
      const vpdFactor = Math.max(0.35, 1.0 - Math.abs(vpd - 1.0) * 0.35);
      growthRateCm = Number((cropObj.maxGrowthRateCm * tempFactor * vpdFactor).toFixed(2));
      plantScale = Number((0.95 + (growthRateCm / cropObj.maxGrowthRateCm) * 0.35).toFixed(2));
      if (cropType === 'Apple Trees') {
        phenology = T >= 18 ? 'Active Fruit Expansion & Canopy Transpiration' : 'Spring Budbreak & Blossom Set';
        cropStressNote = T >= 32 ? 'Mild Sunscald Watch on Exposed Fruit' : 'Balanced Orchard Turgor & Pollination';
      } else if (cropType === 'Corn') {
        phenology = T >= 25 ? 'Rapid C4 Stalk Surge & Tassel/Silk Fill' : 'Vegetative Leaf Whorl Expansion';
        cropStressNote = 'C4 Photosynthesis Operating at High Water-Use Efficiency';
      } else if (cropType === 'Grapes') {
        phenology = T >= 22 ? 'Veraison Sugar (Brix) Accumulation' : 'Shoot Extension Along Trellis Wires';
        cropStressNote = 'Deep Taproot Steady Hydration & Berry Turgor';
      } else {
        phenology = T >= 22 ? 'Vigorous Anthesis & Grain Filling' : 'Rapid Tillering & Culm Elongation';
        cropStressNote = 'Full Stomatal Conductance & Upright Culms';
      }
    } else if (condition === 'drought') {
      growthRateCm = cropType === 'Grapes' ? 0.5 : 0.2;
      plantScale = cropType === 'Grapes' ? 0.86 : 0.74;
      phenology = 'Stomata Clamped / Evaporative Stress';
      if (cropType === 'Corn') cropStressNote = 'C4 Leaf Rolling & Tassel Pollen Desiccation';
      else if (cropType === 'Apple Trees') cropStressNote = 'Foliar Margin Scorch & Early Fruit Drop';
      else if (cropType === 'Grapes') cropStressNote = 'Deep Roots Slow Wilt · Berry Raisining & High Brix';
      else cropStressNote = 'Flag-Leaf Curl & Premature Straw Senescence';
    } else if (condition === 'frost') {
      growthRateCm = 0.0;
      plantScale = cropType === 'Corn' ? 0.58 : 0.68;
      phenology = 'Cryo-Dormancy / Ice Crystal Nucleation';
      if (cropType === 'Corn') cropStressNote = 'Zero Frost Tolerance: C4 Tissue Cryo-Necrosis';
      else if (cropType === 'Apple Trees') cropStressNote = 'Blossom Necrosis & Sap Vascular Freeze';
      else if (cropType === 'Grapes') cropStressNote = 'Spring Shoot Frost Blackening on Cordons';
      else cropStressNote = 'Winter Hardiness Dormancy / Ice-Glazed Blades';
    } else if (condition === 'wildfire') {
      growthRateCm = -0.5;
      plantScale = 0.48;
      phenology = 'Scorched Charcoal Desiccation';
      cropStressNote = cropType === 'Grapes' ? 'Smoke Taint & Charred Vineyard Cordons' : 'Thermal Biomass Combustion & Ash Crust';
    } else if (condition === 'flooded') {
      growthRateCm = 0.45;
      plantScale = 0.88;
      phenology = 'Root Hypoxia & Fungal Pathogen Outbreak';
      if (cropType === 'Grapes') cropStressNote = 'Botrytis Bunch Rot & Powdery Mildew on Berries';
      else if (cropType === 'Apple Trees') cropStressNote = 'Apple Scab Lesions & Saturated Root Zone';
      else if (cropType === 'Corn') cropStressNote = 'Root Hypoxia & Lower-Leaf V-Chlorosis';
      else cropStressNote = 'Fusarium Head Blight & Leaf Rust Pustules';
    } else {
      growthRateCm = 0.4;
      plantScale = 0.74;
      phenology = 'Mechanical Wind Shear & Lodging';
      if (cropType === 'Apple Trees') cropStressNote = 'Bough Flexing & Premature Apple Windfall';
      else if (cropType === 'Wheat') cropStressNote = 'Culm Internode Buckling & Stem Lodging';
      else if (cropType === 'Corn') cropStressNote = 'Brace-Root Gooseneck Lodging & Leaf Shredding';
      else cropStressNote = 'Trellis Cane Whipping & Foliar Stripping';
    }

    // Manual growth stage multiplier (1: 0.58x, 2: 0.80x, 3: 1.04x, 4: 1.28x)
    const stageMultiplier = 0.58 + (manualGrowthStage - 1) * 0.233;
    const finalVisualPlantHeight = Number((plantScale * stageMultiplier).toFixed(2));

    const windDeflection = Math.min(58, Math.round(W * 1.45));
    const leafWilt =
      condition === 'wildfire'
        ? 55
        : condition === 'drought'
        ? Math.min(52, Math.round(vpd * 14))
        : condition === 'frost'
        ? (cropType === 'Corn' ? 46 : 30)
        : 0;
    const fireIntensity = condition === 'wildfire' ? Math.min(1.0, 0.4 + (T - 35) * 0.03 + (W / 40) * 0.3) : 0;

    // Crop-specific physiological visual helpers
    const cornLeafRollFactor = cropType === 'Corn' && (condition === 'drought' || vpd >= 2.0) ? Math.min(1, Math.max(0.25, (vpd - 1.5) / 2.2)) : 0;
    const grapeMoldSeverity = cropType === 'Grapes' && (RH >= 83 && T >= 16) ? Math.min(1, (RH - 80) / 20) : 0;
    const appleWindfallCount = cropType === 'Apple Trees' && manualGrowthStage >= 3 && W >= 14 ? Math.min(6, Math.floor((W - 12) / 3)) : 0;
    const appleSunscaldSeverity = cropType === 'Apple Trees' && T >= 33 ? Math.min(1, (T - 32) / 10) : 0;

    // Soil Hydrology & Thermal Telemetry
    const rawSoilMoisture = Math.round(
      Math.max(
        3,
        Math.min(
          100,
          RH * 0.82 - Math.max(0, T - 18) * 0.9 - W * 0.35 + (irrigationActive ? 22 : 0) + (condition === 'flooded' ? 14 : 0)
        )
      )
    );
    const soilMoisturePct = condition === 'wildfire' ? Math.min(8, rawSoilMoisture) : rawSoilMoisture;
    const soilTempC = Number((T * 0.78 + 3.5 - (soilMoisturePct / 100) * 2.4).toFixed(1));
    const soilState: FarmPredictionData['soilCondition'] =
      condition === 'wildfire'
        ? 'charred_ash'
        : T <= 0
        ? 'frozen_permafrost'
        : condition === 'flooded' || soilMoisturePct >= 82
        ? 'waterlogged_mud'
        : condition === 'drought' || soilMoisturePct <= 24
        ? 'cracked_arid'
        : 'fertile_moist';

    const soilLabel =
      soilState === 'charred_ash'
        ? 'Charred Ash & Embers'
        : soilState === 'frozen_permafrost'
        ? 'Frozen Frost-Heaved Crust'
        : soilState === 'waterlogged_mud'
        ? 'Waterlogged Saturated Mud'
        : soilState === 'cracked_arid'
        ? 'Cracked Desiccated Loam'
        : 'Fertile Moist Humus';

    const soilCrackSeverity = soilState === 'cracked_arid' ? Math.min(1, Math.max(0.3, (30 - soilMoisturePct) / 26)) : 0;
    const soilDustErosion = (soilState === 'cracked_arid' || soilState === 'charred_ash') && W >= 6 ? Math.min(1, (W - 5) / 20) : 0;

    // Atmospheric Cloud Cover Fraction (0..1)
    const cloudCoverFraction = Math.max(0.06, Math.min(1, (RH - 10) / 80));
    const cloudCoverPct = Math.round(cloudCoverFraction * 100);

    // Real-time Anomaly-Driven Soil Moisture Evaporation & Frost Stress Indices
    const effectiveTempAnomalyC = Number((globeSnapshot.tempAnomalyC + (T - globeSnapshot.temperatureC)).toFixed(2));
    const effectiveHumAnomalyPct = Number((globeSnapshot.humidityAnomalyPct + (RH - globeSnapshot.humidityPct)).toFixed(1));

    const evapRateMmDay =
      T <= 0
        ? Number(Math.max(0.05, 0.16 * (W / 10 + 0.3)).toFixed(2))
        : Number(
            Math.max(
              0.2,
              (0.85 + vpd * 1.4 + Math.max(0, effectiveTempAnomalyC) * 0.36) *
                (0.4 + (soilMoisturePct / 100) * 0.78) *
                (1 + Math.min(0.45, W * 0.025)) +
                (irrigationActive ? 1.85 : 0)
            ).toFixed(2)
          );

    const evaporationIntensity =
      T <= 0
        ? 0.08
        : Number(Math.max(0.05, Math.min(1, (evapRateMmDay - 0.35) / 5.0)).toFixed(2));

    const windChillDrop =
      W > 1.5 && T <= 6
        ? Math.max(
            0,
            T - (13.12 + 0.6215 * T - 11.37 * Math.pow(W, 0.16) + 0.3965 * T * Math.pow(W, 0.16))
          )
        : 0;
    const effectiveFrostTemp = T - windChillDrop * 0.45;
    const frostStressIndex =
      effectiveFrostTemp <= 4
        ? Number(Math.max(0, Math.min(1, (4 - effectiveFrostTemp) / 13.5)).toFixed(2))
        : 0;
    const frostStressPct = Math.round(frostStressIndex * 100);

    return {
      es,
      ea,
      vpd,
      wpd,
      condition,
      gdd,
      growthRateCm,
      finalVisualPlantHeight,
      phenology,
      cropStressNote,
      windDeflection,
      leafWilt,
      fireIntensity,
      cornLeafRollFactor,
      grapeMoldSeverity,
      appleWindfallCount,
      appleSunscaldSeverity,
      soilMoisturePct,
      soilTempC,
      soilState,
      soilLabel,
      soilCrackSeverity,
      soilDustErosion,
      cloudCoverFraction,
      cloudCoverPct,
      effectiveTempAnomalyC,
      effectiveHumAnomalyPct,
      evapRateMmDay,
      evaporationIntensity,
      frostStressIndex,
      frostStressPct,
      health:
        condition === 'thriving'
          ? 96
          : condition === 'wildfire'
          ? 10
          : condition === 'frost'
          ? (cropType === 'Corn' ? 12 : cropType === 'Wheat' ? 42 : 26)
          : condition === 'drought'
          ? (cropType === 'Grapes' ? 58 : 38)
          : condition === 'flooded'
          ? (cropType === 'Grapes' ? 44 : 55)
          : 52,
    };
  }, [temperature, humidity, effectiveWind, cropType, manualGrowthStage, irrigationActive, globeSnapshot]);

  // What this does: Calculates polar ice and climate math locally (wind chill, albedo reflection, melt rate, and calving risk).
  // On the website: Updates the glacier cliff, rising ocean water, clouds, and Arctic stats the moment sliders move.
  // Used as: A memoized real-time polar science model and offline fallback.
  const localPolarTelemetry = useMemo(() => {
    const T = temperature;
    const RH = humidity;
    const W = windSpeed;

    // Katabatic wind chill equivalent temperature
    const windChillC = W > 1.3
      ? Number((13.12 + 0.6215 * T - 11.37 * Math.pow(W, 0.16) + 0.3965 * T * Math.pow(W, 0.16)).toFixed(1))
      : T;

    // Albedo reflectivity
    let albedo = 0.85;
    if (albedoBoosterActive) {
      albedo = Math.min(0.92, albedo + 0.08);
    }
    if (T > 0) {
      albedo = Number(Math.max(0.08, 0.65 - T * 0.04 - (W / 40) * 0.1 + (albedoBoosterActive ? 0.08 : 0)).toFixed(2));
    } else if (T > -8) {
      albedo = Number((0.80 + T * 0.015 + (albedoBoosterActive ? 0.05 : 0)).toFixed(2));
    }

    // Basal melt rate & permafrost thaw
    const meltRateCmMonth = T > 0 ? Number((T * 12.5 + (W / 10) * 3.5).toFixed(1)) : 0;
    let permafrostThawCm = T > 0 ? Math.min(220, Math.round(18 + T * 14.5)) : Math.max(5, Math.round(15 + T * 0.4));
    if (thermosyphonActive) {
      permafrostThawCm = Math.max(10, Math.round(permafrostThawCm * 0.4));
    }

    const methaneFluxMgDay = T > 2 && !thermosyphonActive ? Math.min(250, Math.round(Math.pow(T - 1, 1.8) * 8.5)) : 0;
    const calvingRiskPercent = T > 1 ? Math.min(100, Math.round(Math.pow(T, 1.6) * 12 + W * 0.8)) : T > -3 && W > 25 ? Math.min(60, Math.round(W * 1.2)) : 5;

    let condition: 'deep_freeze' | 'stable_ice' | 'ice_calving' | 'blizzard_storm' | 'tundra_thaw' | 'polar_heatwave';
    if (W >= 24) {
      condition = 'blizzard_storm';
    } else if (T >= 6) {
      condition = 'polar_heatwave';
    } else if (T > 0 && calvingRiskPercent >= 45) {
      condition = 'ice_calving';
    } else if (T > 0 && polarBiome === 'permafrost-tundra') {
      condition = 'tundra_thaw';
    } else if (T <= -20) {
      condition = 'deep_freeze';
    } else {
      condition = 'stable_ice';
    }

    let health = 95;
    if (condition === 'polar_heatwave') health = Math.max(8, 25 - Math.round(T - 6) * 3);
    else if (condition === 'ice_calving') health = Math.max(20, 55 - Math.round(calvingRiskPercent * 0.4));
    else if (condition === 'tundra_thaw') health = Math.max(25, 60 - Math.round(T * 4));
    else if (condition === 'blizzard_storm') health = Math.max(30, 70 - Math.round(W * 0.8));

    const cloudCoverFraction = Math.max(
      albedoBoosterActive ? 0.65 : 0.12,
      Math.min(1, (RH - 12) / 76 + (condition === 'blizzard_storm' ? 0.25 : 0) + (albedoBoosterActive ? 0.25 : 0))
    );
    const cloudCoverPct = Math.round(cloudCoverFraction * 100);

    return {
      windChillC,
      albedo,
      meltRateCmMonth,
      permafrostThawCm,
      methaneFluxMgDay,
      calvingRiskPercent,
      condition,
      health,
      cloudCoverFraction,
      cloudCoverPct,
    };
  }, [temperature, humidity, windSpeed, polarBiome, albedoBoosterActive, thermosyphonActive]);

  // What this does: Plays matching nature or hazard sound effects (fire crackle, frost chime, rain, wind, or calving ice).
  // On the website: Gives audio feedback when the user drags sliders into extreme weather conditions (unless muted).
  // Used as: A throttled sound-effect trigger React effect.
  useEffect(() => {
    if (soundMuted || !isOpen) return;
    const now = Date.now();
    if (now - lastSoundTriggerRef.current < 450) return;
    lastSoundTriggerRef.current = now;

    if (environment === 'farm') {
      if (localFarmTelemetry.condition === 'wildfire') soundFx.playFireCrackle();
      else if (localFarmTelemetry.condition === 'frost') soundFx.playFrostChime();
      else if (localFarmTelemetry.condition === 'flooded') soundFx.playRainDrops();
      else if (effectiveWind >= 15) soundFx.playWindBreeze(effectiveWind);
      else if (localFarmTelemetry.condition === 'thriving' && Math.random() < 0.25) soundFx.playBirdChirp();
    } else if (environment === 'polar') {
      if (localPolarTelemetry.condition === 'ice_calving') soundFx.playIceCalving();
      else if (localPolarTelemetry.condition === 'blizzard_storm') soundFx.playBlizzardHowl();
      else if (localPolarTelemetry.condition === 'deep_freeze') soundFx.playFrostChime();
      else if (windSpeed >= 12) soundFx.playWindBreeze(windSpeed);
    }
  }, [environment, localFarmTelemetry.condition, localPolarTelemetry.condition, effectiveWind, windSpeed, soundMuted, isOpen]);

  // What this does: Sends the current temperature, humidity, wind, and crop/biome to the Gemini AI server (with local caching).
  // On the website: Populates the plain-English impact story and recommended farmer/researcher protocols card.
  // Used as: The async AI prediction caller with abort and cache protection.
  const executePrediction = useCallback(async () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    // Check client memory cache first (scoped by place, year, weather, and crop/biome)
    const targetBiome = environment === 'farm' ? cropType : polarBiome;
    const activeWind = environment === 'farm' ? effectiveWind : windSpeed;
    const cacheKey = `${environment}:${globeSnapshot.placeId}:${selectedYear}:${selectedMonth}:${Math.round(temperature)}:${Math.round(humidity)}:${Math.round(activeWind * 2) / 2}:${targetBiome}`;
    if (clientPredictionCache.current.has(cacheKey)) {
      const cached = clientPredictionCache.current.get(cacheKey);
      if (environment === 'farm') {
        setFarmPrediction(cached);
      } else {
        setPolarPrediction(cached);
      }
      setIsLoadingAi(false);
      return;
    }

    setIsLoadingAi(true);

    try {
      if (environment === 'farm') {
        const res = await fetch('/api/predict-farm', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            temperature,
            humidity,
            windSpeed: effectiveWind,
            cropType,
            locationName: globeSnapshot.placeName,
            year: selectedYear,
            month: selectedMonth,
            tempAnomalyC: localFarmTelemetry.effectiveTempAnomalyC,
            humidityAnomalyPct: localFarmTelemetry.effectiveHumAnomalyPct,
            evaporationRateMmDay: localFarmTelemetry.evapRateMmDay,
            frostStressIndex: localFarmTelemetry.frostStressIndex,
            isAiPrediction,
          }),
        });
        if (!res.ok) throw new Error('Farm Prediction API failed');
        const data: FarmPredictionData = await res.json();
        clientPredictionCache.current.set(cacheKey, data);
        setFarmPrediction(data);
      } else {
        const res = await fetch('/api/predict-polar', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            temperature,
            humidity,
            windSpeed,
            biome: polarBiome,
            locationName: globeSnapshot.placeName,
            year: selectedYear,
            month: selectedMonth,
            tempAnomalyC: globeSnapshot.tempAnomalyC,
            isAiPrediction,
          }),
        });
        if (!res.ok) throw new Error('Polar Prediction API failed');
        const data: PolarPredictionData = await res.json();
        clientPredictionCache.current.set(cacheKey, data);
        setPolarPrediction(data);
      }
    } catch (_err: unknown) {
      // Seamless silent fallback to local high-precision telemetry
    } finally {
      setIsLoadingAi(false);
    }
  }, [
    environment,
    temperature,
    humidity,
    effectiveWind,
    windSpeed,
    cropType,
    polarBiome,
    globeSnapshot.placeId,
    globeSnapshot.placeName,
    globeSnapshot.tempAnomalyC,
    selectedYear,
    selectedMonth,
    localFarmTelemetry.effectiveTempAnomalyC,
    localFarmTelemetry.effectiveHumAnomalyPct,
    localFarmTelemetry.evapRateMmDay,
    localFarmTelemetry.frostStressIndex,
    isAiPrediction,
  ]);

  // What this does: Waits 600ms after the user finishes moving a slider before asking the AI server for a new report.
  // On the website: Prevents overwhelming the server while still updating the AI story automatically after slider changes.
  // Used as: A debounced auto-prediction React effect.
  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => {
      executePrediction();
    }, 600);
    return () => clearTimeout(timer);
  }, [isOpen, environment, temperature, humidity, effectiveWind, windSpeed, cropType, polarBiome, selectedYear, selectedMonth, globeSnapshot.placeId, executePrediction]);

  // What this does: Switches the simulator between Farm mode and Polar mode and loads suitable weather values.
  // On the website: Runs when clicking the "🌾 Farm" or "❄️ Polar" toggle buttons in the top bar.
  // Used as: The environment-switch click handler.
  const handleSelectEnvironment = (newEnv: SimulatorEnvironment) => {
    if (newEnv === environment) return;
    soundFx.playChime();
    setEnvironment(newEnv);

    if (newEnv === 'polar' && !globeSnapshot.isGlobeConnected) {
      setTemperature(-18);
      setHumidity(65);
      setWindSpeed(6);
      setIsSyncedToGlobe(false);
    } else {
      setTemperature(globeSnapshot.temperatureC);
      setHumidity(globeSnapshot.humidityPct);
      setWindSpeed(globeSnapshot.windSpeedMs);
      setIsSyncedToGlobe(true);
    }
  };

  // What this does: Sprays cooling mist in Farm mode, dropping air temperature by 2°C and raising humidity by 14%.
  // On the website: Powers the "💦 Irrigate Field" button and animates sprinkler water droplets on the crops and moistens soil.
  // Used as: The farm irrigation intervention handler.
  const handleIrrigate = () => {
    soundFx.playWaterSprinkler();
    setIsSyncedToGlobe(false);
    setIrrigationActive(true);
    setTemperature((t) => Math.max(-10, Math.round((t - 2.0) * 10) / 10));
    setHumidity((h) => Math.min(100, h + 14));
    setTimeout(() => setIrrigationActive(false), 3200);
  };

  // What this does: Advances the farm crop to the next growth stage (Seedling -> Vegetative -> Flowering/Fill -> Mature Harvest).
  // On the website: Powers the "🌿 Feed & Grow Plants" button and visibly grows taller, more mature crops on the screen.
  // Used as: The crop growth booster click handler.
  const handleAccelerateGrowth = () => {
    soundFx.playChime();
    setGrowthBoosterActive(true);
    setManualGrowthStage((prev) => (prev < 4 ? prev + 1 : 1));
    setTimeout(() => setGrowthBoosterActive(false), 1800);
  };

  // What this does: Triggers snow/cloud brightening in Polar mode, cooling the scene by 1.5°C and boosting reflectivity.
  // On the website: Powers the "❄️ Boost Albedo" button to brighten polar clouds and slow down glacial melting.
  // Used as: The polar albedo intervention click handler.
  const handleAlbedoSpray = () => {
    soundFx.playFrostChime();
    setAlbedoBoosterActive(true);
    setTemperature((t) => Math.max(-50, Math.round((t - 1.5) * 10) / 10));
    setTimeout(() => setAlbedoBoosterActive(false), 4500);
  };

  // What this does: Turns snowpack & permafrost cooling insulation on or off in Polar mode.
  // On the website: Powers the "❄️ Pack Igloo Snow" button to lower permafrost thaw and methane venting.
  // Used as: The polar insulation toggle handler.
  const handleToggleThermosyphon = () => {
    soundFx.playTick();
    setThermosyphonActive((prev) => !prev);
  };

  if (!isOpen) return null;

  // Farm Computed Visual Values
  const currentFarmCondition = localFarmTelemetry.condition;
  const currentFarmHealth = farmPrediction?.healthScore ?? localFarmTelemetry.health;
  const currentVpd = Number(localFarmTelemetry.vpd.toFixed(2));
  const currentGrowthRate = localFarmTelemetry.growthRateCm;
  const visualPlantScale = localFarmTelemetry.finalVisualPlantHeight;

  // Polar Computed Visual Values
  const currentPolarCondition = polarPrediction?.condition || localPolarTelemetry.condition;
  const currentPolarHealth = polarPrediction?.healthScore ?? localPolarTelemetry.health;
  const currentAlbedo = polarPrediction?.albedo ?? localPolarTelemetry.albedo;
  const currentWindChill = polarPrediction?.windChillC ?? localPolarTelemetry.windChillC;
  const currentCalvingRisk = polarPrediction?.calvingRiskPercent ?? localPolarTelemetry.calvingRiskPercent;

  // Real-Time Biophysical Impacts of Temperature, Humidity & Wind in Polar Cryosphere
  const polarWaterRisePx = temperature <= 0 ? 0 : Math.min(36, Math.round((temperature / 15) * 36));
  const polarWaterLevelRiseCm = Number((polarWaterRisePx * 0.45).toFixed(1));
  const polarSeaWaterY = 248 - polarWaterRisePx;
  const polarIceMeltFraction = temperature <= 0 ? 0 : Math.min(1, temperature / 14);
  const polarIceMeltPct = Math.round(polarIceMeltFraction * 100);
  const polarFogOpacity = Math.max(0, Math.min(0.85, (humidity - 45) / 55));
  const polarWaveAmplitude = Math.min(8, 1 + (windSpeed / 50) * 7);
  const polarWaveChopCount = Math.min(18, Math.floor(windSpeed / 2.8) + 3);

  // Dynamic Iceberg Calving Animation (Triggered when temperature crosses 0°C melting threshold)
  const isPolarCalving = temperature > 0;
  // Cycle rate scales with temperature: warmer = faster, more frequent detachment events
  const calvingCycleRate = isPolarCalving ? 0.00035 + Math.min(0.00075, (temperature / 15) * 0.00075) : 0;
  const calvingProgress = isPolarCalving ? ((animTime * calvingCycleRate) % 1) : 0;
  const shelfEdgeX = 295 - Math.round(polarIceMeltFraction * 70);

  // Sky Gradients
  let skyThemeClasses = 'from-sky-900 via-sky-800 to-indigo-900';
  if (environment === 'farm') {
    if (viewMode === 'night') skyThemeClasses = 'from-slate-950 via-indigo-950 to-slate-900';
    else if (viewMode === 'thermal') skyThemeClasses = 'from-indigo-950 via-purple-950 to-slate-900';
    else if (viewMode === 'moisture') skyThemeClasses = 'from-cyan-950 via-teal-950 to-slate-900';
    else if (currentFarmCondition === 'wildfire') skyThemeClasses = 'from-red-950 via-orange-950 to-amber-950';
    else if (currentFarmCondition === 'drought') skyThemeClasses = 'from-amber-900/90 via-yellow-950/70 to-stone-900';
    else if (currentFarmCondition === 'frost') skyThemeClasses = 'from-slate-900 via-sky-950 to-slate-950';
    else if (currentFarmCondition === 'flooded' || currentFarmCondition === 'wind_damage') skyThemeClasses = 'from-slate-900 via-stone-900 to-slate-950';
    else skyThemeClasses = 'from-sky-700 via-amber-600/30 to-emerald-900/30';
  } else {
    // Polar Sky
    if (viewMode === 'night' || currentPolarCondition === 'deep_freeze') skyThemeClasses = 'from-slate-950 via-indigo-950 to-emerald-950/50';
    else if (currentPolarCondition === 'blizzard_storm') skyThemeClasses = 'from-slate-800 via-slate-700 to-slate-900';
    else if (currentPolarCondition === 'polar_heatwave') skyThemeClasses = 'from-sky-600 via-cyan-700 to-blue-900';
    else skyThemeClasses = 'from-slate-950 via-sky-950 to-indigo-950';
  }

  // Soil / Terrain colors (responsive to soilState & irrigation)
  const farmGroundColor =
    localFarmTelemetry.soilState === 'charred_ash' ? '#1c1917' :
    localFarmTelemetry.soilState === 'cracked_arid' ? '#78350f' :
    localFarmTelemetry.soilState === 'frozen_permafrost' ? '#475569' :
    localFarmTelemetry.soilState === 'waterlogged_mud' ? '#24170d' :
    irrigationActive ? '#23150a' : '#35200e';

  const cropFill =
    currentFarmCondition === 'wildfire' ? '#44403c' :
    currentFarmCondition === 'drought' ? '#ca8a04' :
    currentFarmCondition === 'frost' ? (cropType === 'Corn' ? '#78716c' : '#93c5fd') :
    currentFarmCondition === 'flooded' ? '#4d7c0f' :
    currentFarmCondition === 'thriving' ? '#16a34a' : '#65a30d';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-1.5 sm:p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-6xl max-h-[90dvh] sm:max-h-[96vh] flex flex-col bg-slate-950 border border-cyan-500/40 rounded-xl sm:rounded-3xl shadow-[0_0_60px_rgba(6,182,212,0.25)] overflow-hidden">
        {/* ========================================================================= */}
        {/* TOP MODAL HEADER: TITLE & DUAL ENVIRONMENT SWITCHER (FARM VS POLAR)       */}
        {/* ========================================================================= */}
        <div className="px-2.5 sm:px-5 py-2 sm:py-3 border-b border-slate-800 bg-slate-900/90 flex flex-wrap items-center justify-between gap-2 sm:gap-3 shrink-0">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className={`w-7 h-7 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center text-white shadow-lg transition-colors ${
              environment === 'farm'
                ? 'bg-gradient-to-br from-emerald-500 to-teal-700 shadow-emerald-500/30'
                : 'bg-gradient-to-br from-sky-400 to-indigo-600 shadow-sky-500/30'
            }`}>
              {environment === 'farm' ? (
                <Sprout className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-100" />
              ) : (
                <Snowflake className="w-4 h-4 sm:w-5 sm:h-5 text-sky-100" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className={`text-[8.5px] sm:text-[10px] font-mono uppercase tracking-wider sm:tracking-widest font-bold ${
                  environment === 'farm' ? 'text-emerald-400' : 'text-sky-300'
                }`}>
                  {environment === 'farm'
                    ? 'NASA Biophysical Agronomy'
                    : 'NASA Polar Cryosphere'}
                </span>
                <span className="hidden sm:flex text-[9px] font-mono px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-300 border border-cyan-700/60 items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                  <span>Real-Time Reactive Sim</span>
                </span>
              </div>
              <h2 className="text-xs sm:text-lg font-bold text-white tracking-wide flex items-center gap-2">
                <span>
                  {environment === 'farm'
                    ? 'Visual Climate Farm'
                    : 'Visual Polar Cryosphere'}
                </span>
                <span className="text-xs font-mono font-normal text-slate-400 hidden md:inline">
                  {environment === 'farm'
                    ? '— Accurate physiological growth & microclimate feedbacks'
                    : '— Glacial calving, albedo feedback & permafrost thaw'}
                </span>
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3">
            {/* Dedicated Environment Switcher: Farm <-> Polar */}
            <div className="flex items-center p-0.5 sm:p-1 rounded-lg sm:rounded-xl bg-slate-950 border border-slate-700 shadow-inner">
              <button
                onClick={() => handleSelectEnvironment('farm')}
                className={`px-2 sm:px-3 py-1 sm:py-1.5 rounded-md sm:rounded-lg text-[10px] sm:text-xs font-mono font-bold flex items-center gap-1 transition-all cursor-pointer ${
                  environment === 'farm'
                    ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <span>🌾 Farm</span>
              </button>
              <button
                onClick={() => handleSelectEnvironment('polar')}
                className={`px-2 sm:px-3 py-1 sm:py-1.5 rounded-md sm:rounded-lg text-[10px] sm:text-xs font-mono font-bold flex items-center gap-1 transition-all cursor-pointer ${
                  environment === 'polar'
                    ? 'bg-gradient-to-r from-sky-500 to-indigo-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <span>❄️ Polar</span>
              </button>
            </div>

            {/* Audio Ambient Mute Toggle */}
            <button
              onClick={() => {
                soundFx.playTick();
                setSoundMuted((m) => !m);
              }}
              className={`p-2 rounded-xl border text-xs font-mono flex items-center gap-1.5 transition-all cursor-pointer ${
                soundMuted
                  ? 'bg-slate-900 border-slate-800 text-slate-500'
                  : 'bg-cyan-950/80 border-cyan-500/50 text-cyan-300'
              }`}
              title={soundMuted ? 'Unmute Environmental Soundscape' : 'Mute Soundscape'}
            >
              {soundMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-cyan-400 animate-pulse" />}
            </button>

            {/* Close Button */}
            <button
              onClick={() => {
                soundFx.playTick();
                onClose();
              }}
              className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer border border-slate-800"
              title="Close Simulator"
              aria-label="Close Simulator"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* MODAL BODY: SCROLLABLE WITH TOUCH ERGONOMICS                               */}
        {/* ========================================================================= */}
        <div
          className="flex-1 overflow-y-auto overscroll-contain touch-pan-y grid grid-cols-1 lg:grid-cols-12 gap-4 p-3 sm:p-5"
          style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
        >
          {/* ========================================================================= */}
          {/* 3D GLOBE CONNECTION STRIP: PLACE -> YEAR -> DATA TELEMETRY -> FARM RESULT */}
          {/* ========================================================================= */}
          <div className="lg:col-span-12 p-2.5 sm:p-3 rounded-2xl bg-gradient-to-r from-slate-900/95 via-slate-900/90 to-cyan-950/50 border border-cyan-500/35 shadow-lg flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {/* Place Chosen on 3D Globe */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-950/90 border border-slate-700/80">
                  <Globe className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span className="text-sm leading-none">{globeSnapshot.flagEmoji}</span>
                  <div className="flex flex-col leading-tight">
                    <span className="text-[9px] font-mono uppercase tracking-wider text-slate-400">
                      {globeSnapshot.isGlobeConnected ? '3D Globe Location' : 'Planetary Baseline'}
                    </span>
                    <span className="text-xs font-bold text-white flex items-center gap-1.5">
                      <span>{globeSnapshot.placeName}</span>
                      <span className="text-[10px] font-mono text-slate-400 hidden sm:inline">
                        ({globeSnapshot.lat.toFixed(1)}°, {globeSnapshot.lng.toFixed(1)}°)
                      </span>
                    </span>
                  </div>
                </div>

                {onOpenCountrySearch && (
                  <button
                    onClick={() => {
                      soundFx.playTick();
                      onOpenCountrySearch();
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-cyan-950/80 hover:bg-cyan-900/90 border border-cyan-500/50 text-cyan-200 text-[11px] font-mono font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                    title="Pick a different country or region on the 3D Globe"
                  >
                    <MapPin className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Pick Place on Globe</span>
                  </button>
                )}

                {/* Year & Month Stepper synced directly to 3D Globe */}
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-950/90 border border-slate-700/80">
                  <Calendar className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <button
                    onClick={() => {
                      if (!onYearChange) return;
                      soundFx.playTick();
                      setIsSyncedToGlobe(true);
                      onYearChange(Math.max(2000, selectedYear - 1));
                    }}
                    disabled={!onYearChange || selectedYear <= 2000}
                    className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-mono text-slate-200 cursor-pointer"
                    title="Previous Year"
                  >
                    −
                  </button>
                  <div className="flex flex-col items-center leading-tight min-w-[68px]">
                    <span className="text-[8.5px] font-mono uppercase text-slate-400">
                      {MONTH_SHORT[selectedMonth - 1] || 'Nov'} · {isAiPrediction || globeSnapshot.isAiPrediction ? 'AI Forecast' : 'NASA Obs'}
                    </span>
                    <strong className="text-xs font-mono text-amber-300">{selectedYear}</strong>
                  </div>
                  <button
                    onClick={() => {
                      if (!onYearChange) return;
                      soundFx.playTick();
                      setIsSyncedToGlobe(true);
                      onYearChange(Math.min(2040, selectedYear + 1));
                    }}
                    disabled={!onYearChange || selectedYear >= 2040}
                    className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-mono text-slate-200 cursor-pointer"
                    title="Next Year"
                  >
                    +
                  </button>
                  {onYearChange && (
                    <input
                      type="range"
                      min={2000}
                      max={2040}
                      step={1}
                      value={selectedYear}
                      onChange={(e) => {
                        setIsSyncedToGlobe(true);
                        onYearChange(parseInt(e.target.value, 10));
                      }}
                      className="w-20 sm:w-28 h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-400 touch-pan-x"
                      title="Scrub Timeline Year (2000-2040)"
                    />
                  )}
                  {onMonthChange && (
                    <select
                      value={selectedMonth}
                      onChange={(e) => {
                        setIsSyncedToGlobe(true);
                        onMonthChange(parseInt(e.target.value, 10));
                      }}
                      className="bg-slate-900 border border-slate-700 rounded-lg px-1.5 py-0.5 text-[10px] font-mono text-slate-200 cursor-pointer"
                      aria-label="Select Month"
                    >
                      {MONTH_SHORT.map((mName, idx) => (
                        <option key={mName} value={idx + 1}>
                          {mName}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              {/* Sync Status & Live Causal Chain: Globe Telemetry -> Simulator Result */}
              <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono">
                <div className="flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-950/80 border border-slate-800 text-slate-300">
                  <span className="text-slate-400">Globe ΔT:</span>
                  <strong className={localFarmTelemetry.effectiveTempAnomalyC >= 1 ? 'text-amber-300' : localFarmTelemetry.effectiveTempAnomalyC < 0 ? 'text-sky-300' : 'text-emerald-300'}>
                    {localFarmTelemetry.effectiveTempAnomalyC >= 0 ? '+' : ''}
                    {localFarmTelemetry.effectiveTempAnomalyC.toFixed(2)}°C
                  </strong>
                  <span className="text-slate-600">→</span>
                  {environment === 'farm' ? (
                    <>
                      <span className="text-slate-400">Result:</span>
                      <strong className="text-emerald-300">
                        {cropType} · {currentFarmCondition.replace('_', ' ').toUpperCase()} ({currentFarmHealth}%)
                      </strong>
                    </>
                  ) : (
                    <>
                      <span className="text-slate-400">Result:</span>
                      <strong className="text-sky-300">
                        {currentPolarCondition.replace('_', ' ').toUpperCase()} ({currentPolarHealth}%)
                      </strong>
                    </>
                  )}
                </div>

                <button
                  onClick={() => {
                    soundFx.playTick();
                    setTemperature(globeSnapshot.temperatureC);
                    setHumidity(globeSnapshot.humidityPct);
                    setWindSpeed(globeSnapshot.windSpeedMs);
                    if (environment === 'farm') {
                      setCropType(globeSnapshot.recommendedCrop);
                    }
                    setIsSyncedToGlobe(true);
                  }}
                  className={`px-2.5 py-1 rounded-xl font-bold border flex items-center gap-1.5 transition-all cursor-pointer ${
                    isSyncedToGlobe
                      ? 'bg-emerald-950/70 border-emerald-500/50 text-emerald-300'
                      : 'bg-amber-950/80 hover:bg-amber-900/90 border-amber-500/60 text-amber-200 animate-pulse'
                  }`}
                  title={isSyncedToGlobe ? 'Inputs live-synced to selected 3D Globe place & year' : 'Manual slider override active — click to re-sync to 3D Globe data'}
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>{isSyncedToGlobe ? 'Synced to Globe' : 'Re-Sync to Globe'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* ========================================================================= */}
          {/* LEFT COLUMN: THE INTERACTIVE VISUAL CANVAS (7 COLS)                       */}
          {/* ========================================================================= */}
          <div className="lg:col-span-7 flex flex-col gap-3">
            {/* Top Toolbar: Camera Mode & Particle Anomaly Overlay Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
              <div className="flex items-center gap-2">
                <span className="text-slate-400 flex items-center gap-1.5 text-[11px] uppercase font-bold">
                  <Camera className="w-3.5 h-3.5 text-cyan-400" />
                  <span>{environment === 'farm' ? 'Camera:' : 'Cryo Sensor:'}</span>
                </span>
                <div className="flex items-center gap-1 bg-slate-900/90 p-1 rounded-xl border border-slate-800">
                  {(
                    [
                      { id: 'natural', label: environment === 'farm' ? 'Daylight' : 'Natural Ice', icon: Sun },
                      { id: 'thermal', label: 'Thermal IR', icon: Thermometer },
                      { id: 'moisture', label: environment === 'farm' ? 'VPD Vapor' : 'Snow Sat', icon: Droplets },
                      { id: 'night', label: environment === 'farm' ? 'Night / Glow' : 'Aurora Night', icon: Eye },
                    ] as const
                  ).map((mode) => {
                    const Icon = mode.icon;
                    return (
                      <button
                        key={mode.id}
                        onClick={() => {
                          soundFx.playTick();
                          setViewMode(mode.id);
                        }}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-all cursor-pointer ${
                          viewMode === mode.id
                            ? 'bg-cyan-500 text-slate-950 shadow-md font-extrabold'
                            : 'text-slate-400 hover:text-white hover:bg-slate-800'
                        }`}
                      >
                        <Icon className="w-3 h-3" />
                        <span>{mode.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {environment === 'farm' && (
                <div className="flex items-center gap-1 bg-slate-900/90 p-1 rounded-xl border border-slate-800">
                  <span className="text-[9.5px] text-slate-400 px-1.5 uppercase font-bold hidden sm:inline">
                    Particles:
                  </span>
                  {(
                    [
                      { id: 'auto', label: 'Auto' },
                      { id: 'evaporation', label: '💧 Evap' },
                      { id: 'frost', label: '❄️ Frost' },
                      { id: 'off', label: 'Off' },
                    ] as const
                  ).map((pMode) => (
                    <button
                      key={pMode.id}
                      onClick={() => {
                        soundFx.playTick();
                        setParticleOverlayMode(pMode.id);
                      }}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                        particleOverlayMode === pMode.id
                          ? 'bg-emerald-500 text-slate-950 shadow-sm font-extrabold'
                          : 'text-slate-400 hover:text-white hover:bg-slate-800'
                      }`}
                    >
                      {pMode.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Visual Farm / Polar Canvas Container */}
            <div
              className={`relative w-full h-[290px] sm:h-[400px] rounded-2xl overflow-hidden border border-slate-700/80 shadow-2xl bg-gradient-to-b ${skyThemeClasses} transition-colors duration-700 select-none touch-pan-y`}
              style={{ touchAction: 'pan-y' }}
            >
              {/* Heat Haze Filter for High Temperatures in Farm */}
              <svg className="absolute w-0 h-0" aria-hidden="true">
                <defs>
                  <filter id="simHeatHaze">
                    <feTurbulence type="fractalNoise" baseFrequency="0.02 0.15" numOctaves="2" result="noise">
                      <animate attributeName="baseFrequency" dur="8s" values="0.02 0.15; 0.03 0.25; 0.02 0.15" repeatCount="indefinite" />
                    </feTurbulence>
                    <feDisplacementMap in="SourceGraphic" in2="noise" scale="6" xChannelSelector="R" yChannelSelector="G" />
                  </filter>
                </defs>
              </svg>

              {/* Status Badge Overlay */}
              <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-2">
                <span
                  className={`px-3 py-1 rounded-full text-xs font-mono font-bold uppercase tracking-wider border shadow-lg flex items-center gap-1.5 ${
                    environment === 'farm'
                      ? currentFarmCondition === 'wildfire'
                        ? 'bg-rose-950/90 text-rose-200 border-rose-500/80 shadow-[0_0_20px_rgba(244,63,94,0.5)] animate-pulse'
                        : currentFarmCondition === 'drought'
                        ? 'bg-amber-950/90 text-amber-200 border-amber-500/80'
                        : currentFarmCondition === 'frost'
                        ? 'bg-sky-950/90 text-sky-200 border-sky-400/80'
                        : 'bg-emerald-950/90 text-emerald-200 border-emerald-400/80 shadow-[0_0_15px_rgba(16,185,129,0.3)]'
                      : environment === 'polar'
                      ? currentPolarCondition === 'ice_calving'
                        ? 'bg-rose-950/90 text-rose-200 border-rose-500/80 animate-pulse'
                        : currentPolarCondition === 'blizzard_storm'
                        ? 'bg-indigo-950/90 text-indigo-200 border-indigo-400/80'
                        : currentPolarCondition === 'polar_heatwave'
                        ? 'bg-amber-950/90 text-amber-200 border-amber-500/80'
                        : 'bg-sky-950/90 text-sky-200 border-sky-400/80 shadow-[0_0_15px_rgba(56,189,248,0.3)]'
                      : 'bg-slate-900 text-slate-300 border-slate-700'
                  }`}
                >
                  {environment === 'farm' ? (
                    <>
                      {currentFarmCondition === 'wildfire' && <Flame className="w-3.5 h-3.5 text-rose-400" />}
                      {currentFarmCondition === 'drought' && <Sun className="w-3.5 h-3.5 text-amber-400" />}
                      {currentFarmCondition === 'frost' && <Snowflake className="w-3.5 h-3.5 text-sky-400" />}
                      {currentFarmCondition === 'thriving' && <Sprout className="w-3.5 h-3.5 text-emerald-400" />}
                      <span>{farmPrediction?.title || localFarmTelemetry.condition.toUpperCase()}</span>
                    </>
                  ) : (
                    <>
                      {currentPolarCondition === 'ice_calving' && <Flame className="w-3.5 h-3.5 text-rose-400" />}
                      {currentPolarCondition === 'blizzard_storm' && <Wind className="w-3.5 h-3.5 text-indigo-400" />}
                      {currentPolarCondition === 'deep_freeze' && <Snowflake className="w-3.5 h-3.5 text-sky-400" />}
                      <span>{polarPrediction?.title || localPolarTelemetry.condition.toUpperCase()}</span>
                    </>
                  )}
                </span>

                <span className="px-2.5 py-1 rounded-full bg-slate-950/85 backdrop-blur-md border border-slate-700 text-xs font-mono font-bold text-slate-200">
                  {environment === 'farm' ? 'Canopy Health: ' : 'Ice Shelf Stability: '}
                  <strong className={(environment === 'farm' ? currentFarmHealth : currentPolarHealth) >= 70 ? 'text-emerald-400' : (environment === 'farm' ? currentFarmHealth : currentPolarHealth) <= 35 ? 'text-rose-400' : 'text-amber-400'}>
                    {environment === 'farm' ? currentFarmHealth : currentPolarHealth}%
                  </strong>
                </span>

                {/* Farm Plant Growth Rate Badge */}
                {environment === 'farm' && (
                  <span className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-950/85 border border-emerald-600/70 text-xs font-mono font-bold text-emerald-300 shadow-md">
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Growth: <strong className="text-white">+{currentGrowthRate} cm/day</strong></span>
                  </span>
                )}

                {/* Polar Albedo Badge */}
                {environment === 'polar' && (
                  <span className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-950/85 border border-sky-600/70 text-xs font-mono font-bold text-sky-300 shadow-md">
                    <Sun className="w-3.5 h-3.5 text-sky-400" />
                    <span>Albedo: <strong className="text-white">{currentAlbedo}</strong></span>
                  </span>
                )}

                <span className="hidden md:flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-950/70 border border-slate-800 text-[10px] font-mono text-cyan-300">
                  <span className={`w-1.5 h-1.5 rounded-full ${isLoadingAi ? 'bg-amber-400 animate-spin' : 'bg-emerald-400'}`} />
                  <span>{isLoadingAi ? 'AI Predicting...' : 'AI Active'}</span>
                </span>
              </div>

              {/* ===================================================================== */}
              {/* SVG VISUAL CANVAS: CONDITIONAL RENDERING (FARM VS POLAR)              */}
              {/* ===================================================================== */}
              {environment === 'farm' ? (
                <>
                  {/* =================================================================== */}
                  {/* 🌾 FARM SVG: CLOUDS, SOIL EFFECTS & 4 REALISTIC SCIENTIFIC CROPS    */}
                  {/* =================================================================== */}
                  <svg
                    viewBox="0 0 640 400"
                    className={`w-full h-full select-none pointer-events-none ${temperature >= 35 ? 'filter-[url(#simHeatHaze)]' : ''}`}
                    preserveAspectRatio="xMidYMid slice"
                  >
                  <defs>
                    {/* Farm Soil Surface & Subsurface Horizon Gradients */}
                    <linearGradient id="farmSoilSurfaceGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor={farmGroundColor} />
                      <stop
                        offset="100%"
                        stopColor={
                          localFarmTelemetry.soilState === 'charred_ash'
                            ? '#09090b'
                            : localFarmTelemetry.soilState === 'cracked_arid'
                            ? '#451a03'
                            : localFarmTelemetry.soilState === 'frozen_permafrost'
                            ? '#1e293b'
                            : localFarmTelemetry.soilState === 'waterlogged_mud'
                            ? '#0f0a06'
                            : '#1c1008'
                        }
                      />
                    </linearGradient>

                    <linearGradient id="farmSoilHorizonGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop
                        offset="0%"
                        stopColor={
                          localFarmTelemetry.soilState === 'frozen_permafrost'
                            ? '#64748b'
                            : localFarmTelemetry.soilState === 'waterlogged_mud'
                            ? '#1e293b'
                            : localFarmTelemetry.soilState === 'charred_ash'
                            ? '#18181b'
                            : localFarmTelemetry.soilState === 'cracked_arid'
                            ? '#78350f'
                            : '#3f2612'
                        }
                      />
                      <stop
                        offset="100%"
                        stopColor={
                          localFarmTelemetry.soilState === 'frozen_permafrost'
                            ? '#94a3b8'
                            : localFarmTelemetry.soilState === 'waterlogged_mud'
                            ? '#0284c7'
                            : localFarmTelemetry.soilState === 'charred_ash'
                            ? '#09090b'
                            : localFarmTelemetry.soilState === 'cracked_arid'
                            ? '#451a03'
                            : '#1c1108'
                        }
                      />
                    </linearGradient>

                    {/* Standing Muddy Puddle Gradient */}
                    <radialGradient id="farmPuddleGrad" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.6" />
                      <stop offset="65%" stopColor="#0284c7" stopOpacity="0.45" />
                      <stop offset="100%" stopColor="#1e293b" stopOpacity="0.2" />
                    </radialGradient>

                    {/* Farm Cloud Shading Gradient */}
                    <linearGradient id="farmCloudGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                      {viewMode === 'thermal' ? (
                        <>
                          <stop offset="0%" stopColor="#c4b5fd" stopOpacity="0.88" />
                          <stop offset="100%" stopColor="#4c1d95" stopOpacity="0.72" />
                        </>
                      ) : viewMode === 'moisture' ? (
                        <>
                          <stop offset="0%" stopColor="#a5f3fc" stopOpacity="0.92" />
                          <stop offset="100%" stopColor="#0e7490" stopOpacity="0.75" />
                        </>
                      ) : currentFarmCondition === 'wildfire' ? (
                        <>
                          <stop offset="0%" stopColor="#57534e" stopOpacity="0.92" />
                          <stop offset="65%" stopColor="#292524" stopOpacity="0.9" />
                          <stop offset="100%" stopColor="#ea580c" stopOpacity="0.7" />
                        </>
                      ) : currentFarmCondition === 'flooded' || humidity >= 82 ? (
                        <>
                          <stop offset="0%" stopColor="#94a3b8" stopOpacity="0.95" />
                          <stop offset="55%" stopColor="#64748b" stopOpacity="0.92" />
                          <stop offset="100%" stopColor="#334155" stopOpacity="0.9" />
                        </>
                      ) : viewMode === 'night' ? (
                        <>
                          <stop offset="0%" stopColor="#64748b" stopOpacity="0.75" />
                          <stop offset="100%" stopColor="#1e293b" stopOpacity="0.65" />
                        </>
                      ) : (
                        <>
                          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.96" />
                          <stop offset="65%" stopColor="#f1f5f9" stopOpacity="0.92" />
                          <stop offset="100%" stopColor="#cbd5e1" stopOpacity="0.85" />
                        </>
                      )}
                    </linearGradient>
                  </defs>

                  {/* Solar Orb / Moon */}
                  {viewMode === 'night' ? (
                    <circle cx="520" cy="58" r="16" fill="#e2e8f0" opacity="0.85" />
                  ) : currentFarmCondition !== 'wildfire' && (
                    <g opacity={Math.max(0.2, 1 - localFarmTelemetry.cloudCoverFraction * 0.65)}>
                      <circle cx="525" cy="60" r="28" fill="#fef08a" opacity="0.18" />
                      <circle cx="525" cy="60" r="16" fill={currentFarmCondition === 'drought' ? '#fbbf24' : '#fef9c3'} opacity="0.9" />
                    </g>
                  )}

                  {/* =================================================================== */}
                  {/* FARM ATMOSPHERIC CLOUDS (Drifting with Wind & Scaling with RH%)      */}
                  {/* =================================================================== */}
                  <g>
                    {[
                      { baseX: 40, y: 42, scale: 1.05, speed: 0.011, threshold: 0.05 },
                      { baseX: 210, y: 66, scale: 0.88, speed: 0.014, threshold: 0.18 },
                      { baseX: 390, y: 36, scale: 1.18, speed: 0.009, threshold: 0.30 },
                      { baseX: 540, y: 74, scale: 0.95, speed: 0.013, threshold: 0.45 },
                      { baseX: 130, y: 92, scale: 0.78, speed: 0.016, threshold: 0.60 },
                      { baseX: 315, y: 86, scale: 1.12, speed: 0.012, threshold: 0.74 },
                    ].map((cld, cIdx) => {
                      const cover = localFarmTelemetry.cloudCoverFraction;
                      const isWildfireSmoke = currentFarmCondition === 'wildfire';
                      const visibleThreshold = isWildfireSmoke ? cIdx * 0.12 : cld.threshold;
                      if (cover < visibleThreshold && !isWildfireSmoke) return null;

                      const driftSpeed = Math.max(0.5, effectiveWind * 0.65 + 0.8);
                      const cx = ((cld.baseX + animTime * cld.speed * driftSpeed) % 760) - 80;
                      const cy = cld.y + Math.sin(animTime * 0.001 + cIdx) * 1.8;
                      const cloudOpacity = isWildfireSmoke
                        ? 0.82
                        : Math.min(0.95, Math.max(0.25, (cover - visibleThreshold + 0.25) * 1.25));

                      return (
                        <g key={cIdx} transform={`translate(${cx}, ${cy}) scale(${cld.scale})`} opacity={cloudOpacity}>
                          {/* Layered Volumetric Cloud Puffs */}
                          <ellipse cx="0" cy="8" rx="34" ry="12" fill="url(#farmCloudGrad)" />
                          <circle cx="-18" cy="2" r="14" fill="url(#farmCloudGrad)" />
                          <circle cx="-2" cy="-5" r="18" fill="url(#farmCloudGrad)" />
                          <circle cx="17" cy="0" r="13" fill="url(#farmCloudGrad)" />
                          {/* Subtle Sunlit Top Highlight */}
                          {!isWildfireSmoke && humidity < 85 && viewMode !== 'night' && (
                            <path
                              d="M-24,-2 Q-2,-20 20,-4"
                              fill="none"
                              stroke="#ffffff"
                              strokeWidth="1.6"
                              opacity="0.55"
                              strokeLinecap="round"
                            />
                          )}
                        </g>
                      );
                    })}
                  </g>

                  {/* Cloud Precipitation: Rain Streaks (High RH >= 82% & T > 1°C) or Snow Flurries (T <= 0°C & RH >= 45%) */}
                  {humidity >= 82 && temperature > 1 && currentFarmCondition !== 'wildfire' && (
                    <g stroke="#7dd3fc" strokeWidth="1.3" opacity={Math.min(0.85, (humidity - 78) / 22)} strokeLinecap="round">
                      {Array.from({ length: 28 }).map((_, rIdx) => {
                        const dropCycle = (animTime * 0.0022 + rIdx * 0.13) % 1;
                        const slant = Math.min(28, effectiveWind * 1.1);
                        const rx = ((rIdx * 27 + animTime * 0.04) % 660) - 10;
                        const ry = 75 + dropCycle * 290;
                        return (
                          <line
                            key={rIdx}
                            x1={rx}
                            y1={ry}
                            x2={rx + slant * 0.22}
                            y2={ry + 11}
                          />
                        );
                      })}
                    </g>
                  )}

                  {temperature <= 0 && humidity >= 45 && (
                    <g fill="#f8fafc" opacity="0.85">
                      {Array.from({ length: 24 }).map((_, sIdx) => {
                        const snowCycle = (animTime * 0.00055 + sIdx * 0.17) % 1;
                        const sx = ((sIdx * 31 + Math.sin(animTime * 0.002 + sIdx) * 14 + animTime * effectiveWind * 0.025) % 650);
                        const sy = 65 + snowCycle * 310;
                        return <circle key={sIdx} cx={sx} cy={sy} r={1.4 + (sIdx % 3) * 0.55} />;
                      })}
                    </g>
                  )}

                  {/* Distant Mountains */}
                  <path d="M0,210 Q90,165 210,195 T450,180 T640,190 L640,400 L0,400 Z" className={currentFarmCondition === 'wildfire' ? 'fill-[#1c1917]' : currentFarmCondition === 'drought' ? 'fill-[#451a03]' : currentFarmCondition === 'frost' ? 'fill-[#1e293b]' : 'fill-[#064e3b]'} opacity="0.7" />
                  <path d="M0,230 Q160,195 340,225 T640,215 L640,400 L0,400 Z" className={currentFarmCondition === 'wildfire' ? 'fill-[#292524]' : currentFarmCondition === 'drought' ? 'fill-[#713f12]' : currentFarmCondition === 'frost' ? 'fill-[#334155]' : 'fill-[#047857]'} opacity="0.85" />

                  {/* Optional Windbreak Shelterbelt Tree Line (Visible when Plant Windbreak is ON) */}
                  {shelterbeltActive && (
                    <g transform="translate(8, 195)">
                      {[0, 14, 28, 42, 56].map((tx, idx) => (
                        <g key={idx} transform={`translate(${tx}, ${idx % 2 === 0 ? 0 : 4})`}>
                          <rect x="4" y="34" width="4" height="16" fill="#451a03" />
                          <polygon points="6,2 -4,26 16,26" fill="#065f46" stroke="#10b981" strokeWidth="0.6" />
                          <polygon points="6,12 -5,36 17,36" fill="#047857" stroke="#10b981" strokeWidth="0.6" />
                        </g>
                      ))}
                    </g>
                  )}

                  {/* =================================================================== */}
                  {/* DYNAMIC FARM SOIL TERRAIN & SCIENTIFIC SOIL EFFECTS                 */}
                  {/* =================================================================== */}
                  <path d="M0,250 Q260,240 640,255 L640,400 L0,400 Z" fill="url(#farmSoilSurfaceGrad)" className="transition-colors duration-700" />

                  {/* Perspective Tilled Soil Furrows & Cultivation Ridges */}
                  <g
                    stroke={
                      localFarmTelemetry.soilState === 'frozen_permafrost'
                        ? '#64748b'
                        : localFarmTelemetry.soilState === 'cracked_arid'
                        ? '#92400e'
                        : localFarmTelemetry.soilState === 'charred_ash'
                        ? '#27272a'
                        : '#1c1008'
                    }
                    strokeWidth="1.3"
                    opacity="0.5"
                    fill="none"
                  >
                    <path d="M0,278 Q320,272 640,280" />
                    <path d="M0,308 Q320,302 640,312" />
                    <path d="M0,342 Q320,336 640,347" />
                    <path d="M0,378 Q320,373 640,382" />
                  </g>

                  {/* Soil Effect 1: Fertile Organic Humus & Micro-Clover Speckles */}
                  {localFarmTelemetry.soilState === 'fertile_moist' && (
                    <g opacity="0.55">
                      {[
                        { x: 48, y: 266 }, { x: 145, y: 292 }, { x: 245, y: 274 }, { x: 380, y: 298 },
                        { x: 475, y: 270 }, { x: 112, y: 332 }, { x: 295, y: 356 }, { x: 510, y: 334 },
                        { x: 195, y: 368 }, { x: 428, y: 366 },
                      ].map((dot, idx) => (
                        <g key={idx}>
                          <circle cx={dot.x} cy={dot.y} r="1.4" fill="#16a34a" />
                          <circle cx={dot.x + 5} cy={dot.y + 2} r="1" fill="#57341a" />
                        </g>
                      ))}
                    </g>
                  )}

                  {/* Soil Effect 2: Desiccated Drought Polygonal Cracks & Wind Dust Saltation */}
                  {localFarmTelemetry.soilState === 'cracked_arid' && (
                    <g>
                      <g
                        stroke="#2e1808"
                        strokeWidth={1.2 + localFarmTelemetry.soilCrackSeverity * 1.4}
                        fill="none"
                        opacity={0.55 + localFarmTelemetry.soilCrackSeverity * 0.4}
                        strokeLinecap="round"
                      >
                        <path d="M45,274 L72,286 L92,279 L120,298 M72,286 L65,308 L85,320" />
                        <path d="M165,286 L195,299 L222,292 L248,318 M195,299 L188,325" />
                        <path d="M290,275 L322,290 L348,284 L376,306 M322,290 L315,318 L335,332" />
                        <path d="M415,292 L448,308 L475,301 L505,325 M448,308 L442,334" />
                        <path d="M110,340 L142,354 L168,348 L195,372 M142,354 L132,378" />
                        <path d="M340,342 L372,358 L402,350 L430,375 M372,358 L366,380" />
                        <path d="M495,338 L528,354 L556,346 L584,370" />
                      </g>
                      {/* Topsoil Wind Erosion Dust Streaks */}
                      {localFarmTelemetry.soilDustErosion > 0 && (
                        <g stroke="#d6b48a" strokeWidth="1.6" opacity={localFarmTelemetry.soilDustErosion * 0.7} strokeLinecap="round">
                          {Array.from({ length: 8 }).map((_, dIdx) => {
                            const dx = ((dIdx * 85 + animTime * 0.08 * (effectiveWind * 0.35 + 1)) % 680) - 40;
                            const dy = 272 + (dIdx % 4) * 28;
                            return <line key={dIdx} x1={dx} y1={dy} x2={dx + 28 + effectiveWind * 0.8} y2={dy - 2} />;
                          })}
                        </g>
                      )}
                    </g>
                  )}

                  {/* Soil Effect 3: Waterlogged Mud Puddles & Animated Rain Ripples */}
                  {localFarmTelemetry.soilState === 'waterlogged_mud' && (
                    <g>
                      {[
                        { cx: 120, cy: 294, rx: 38, ry: 7 },
                        { cx: 295, cy: 324, rx: 52, ry: 9 },
                        { cx: 470, cy: 296, rx: 42, ry: 7.5 },
                        { cx: 210, cy: 362, rx: 46, ry: 8 },
                        { cx: 430, cy: 364, rx: 50, ry: 8.5 },
                      ].map((puddle, pIdx) => {
                        const ripple = ((animTime * 0.0018 + pIdx * 0.37) % 1);
                        return (
                          <g key={pIdx}>
                            <ellipse cx={puddle.cx} cy={puddle.cy} rx={puddle.rx} ry={puddle.ry} fill="url(#farmPuddleGrad)" />
                            <ellipse
                              cx={puddle.cx + (pIdx % 2 === 0 ? -6 : 8)}
                              cy={puddle.cy}
                              rx={4 + ripple * (puddle.rx * 0.55)}
                              ry={1.2 + ripple * (puddle.ry * 0.55)}
                              fill="none"
                              stroke="#bae6fd"
                              strokeWidth="0.9"
                              opacity={0.75 * (1 - ripple)}
                            />
                          </g>
                        );
                      })}
                    </g>
                  )}

                  {/* Soil Effect 4: Frozen Permafrost Crust & Shimmering Hoarfrost Needles */}
                  {localFarmTelemetry.soilState === 'frozen_permafrost' && (
                    <g>
                      <path
                        d="M0,254 Q180,247 360,254 T640,257 L640,270 Q320,264 0,268 Z"
                        fill="#cbd5e1"
                        opacity="0.45"
                      />
                      <g stroke="#e0f2fe" strokeWidth="1.2" opacity="0.72" strokeLinecap="round">
                        {[55, 115, 178, 240, 305, 365, 430, 495, 560].map((fx, fIdx) => {
                          const fy = 268 + (fIdx % 3) * 32;
                          return (
                            <g key={fIdx} transform={`translate(${fx}, ${fy})`}>
                              <line x1="-8" y1="2" x2="8" y2="-2" />
                              <line x1="-4" y1="-3" x2="4" y2="3" />
                              <polygon points="0,-5 2,0 0,3 -2,0" fill="#bae6fd" stroke="none" />
                            </g>
                          );
                        })}
                      </g>
                    </g>
                  )}

                  {/* Soil Effect 5: Charred Ash Crust, Glowing Soil Embers & Rising Ground Smoke */}
                  {localFarmTelemetry.soilState === 'charred_ash' && (
                    <g>
                      {[
                        { x: 95, y: 290 }, { x: 190, y: 325 }, { x: 310, y: 285 },
                        { x: 405, y: 345 }, { x: 515, y: 305 }, { x: 250, y: 365 },
                      ].map((emb, eIdx) => {
                        const pulse = 0.45 + Math.sin(animTime * 0.008 + eIdx * 1.3) * 0.45;
                        const smokePhase = (animTime * 0.0009 + eIdx * 0.22) % 1;
                        return (
                          <g key={eIdx}>
                            <ellipse cx={emb.x} cy={emb.y} rx="14" ry="3.5" fill="#ea580c" opacity={pulse * 0.55} />
                            <ellipse cx={emb.x} cy={emb.y} rx="6" ry="1.8" fill="#fde047" opacity={pulse * 0.75} />
                            <circle
                              cx={emb.x + smokePhase * effectiveWind * 2.5}
                              cy={emb.y - smokePhase * 42}
                              r={3 + smokePhase * 6}
                              fill="#57534e"
                              opacity={0.45 * (1 - smokePhase)}
                            />
                          </g>
                        );
                      })}
                    </g>
                  )}

                  {/* Soil Effect 6: Active Irrigation Wetting Front & Sprinkler Mist */}
                  {irrigationActive && (
                    <g>
                      {[110, 220, 330, 440, 540].map((ix, iIdx) => {
                        const sprayPhase = (animTime * 0.003 + iIdx * 0.2) % 1;
                        return (
                          <g key={iIdx}>
                            {/* Damp Wetting Halo on Soil */}
                            <ellipse cx={ix} cy={325 + (iIdx % 2) * 24} rx={24 + sprayPhase * 16} ry={5 + sprayPhase * 3} fill="#0c4a6e" opacity="0.5" />
                            {/* Overhead Sprinkler Mist Arc */}
                            <path
                              d={`M${ix - 24},290 Q${ix},252 ${ix + 24},290`}
                              fill="none"
                              stroke="#38bdf8"
                              strokeWidth="1.6"
                              strokeDasharray="3 3"
                              opacity={0.85}
                            />
                            <circle cx={ix - 14 + sprayPhase * 28} cy={272 + sprayPhase * 38} r="2" fill="#bae6fd" opacity={1 - sprayPhase} />
                          </g>
                        );
                      })}
                    </g>
                  )}

                  {/* Subsurface Soil Horizon Cutaway Bar (Shows root-zone moisture & thermal depth) */}
                  <g>
                    <rect x="0" y="384" width="640" height="16" fill="url(#farmSoilHorizonGrad)" opacity="0.92" />
                    <line x1="0" y1="384" x2="640" y2="384" stroke="#0f172a" strokeWidth="1" opacity="0.6" />
                    {/* Root-zone moisture saturation indicator bar inside soil horizon */}
                    <rect
                      x="0"
                      y="393"
                      width={Math.max(24, (localFarmTelemetry.soilMoisturePct / 100) * 640)}
                      height="7"
                      fill={
                        localFarmTelemetry.soilState === 'frozen_permafrost'
                          ? '#7dd3fc'
                          : localFarmTelemetry.soilState === 'charred_ash'
                          ? '#f97316'
                          : '#0ea5e9'
                      }
                      opacity={localFarmTelemetry.soilState === 'cracked_arid' ? 0.45 : 0.7}
                    />
                  </g>

                  {/* Barn Architecture */}
                  <g transform="translate(85, 170)">
                    <rect x="0" y="30" width="76" height="55" fill="#991b1b" stroke="#7f1d1d" strokeWidth="1.5" rx="2" />
                    <polygon points="-6,30 18,5 58,5 82,30" fill={currentFarmCondition === 'frost' ? '#cbd5e1' : '#f8fafc'} stroke="#e2e8f0" strokeWidth="1.5" />
                    <rect x="26" y="52" width="24" height="33" fill="#450a0a" />
                    <line x1="26" y1="52" x2="50" y2="85" stroke="#f8fafc" strokeWidth="1.2" />
                    <line x1="50" y1="52" x2="26" y2="85" stroke="#f8fafc" strokeWidth="1.2" />
                    <rect x="33" y="18" width="10" height="10" fill={viewMode === 'night' ? '#fbbf24' : '#fed7aa'} stroke="#7f1d1d" strokeWidth="1" />
                    <rect x="82" y="15" width="24" height="70" fill="#64748b" rx="4" />
                    <ellipse cx="94" cy="15" rx="12" ry="7" fill="#94a3b8" />
                  </g>

                  {/* Spinning Windmill */}
                  <g transform="translate(515, 145)">
                    <polygon points="14,0 36,0 45,115 5,115" fill="#334155" stroke="#1e293b" strokeWidth="1.5" />
                    <line x1="12" y1="30" x2="38" y2="30" stroke="#0f172a" strokeWidth="1.5" />
                    <line x1="9" y1="65" x2="41" y2="65" stroke="#0f172a" strokeWidth="1.5" />
                    <circle cx="25" cy="0" r="6" fill="#f8fafc" stroke="#0284c7" strokeWidth="1.5" />
                    <g transform={`translate(25, 0) rotate(${windmillAngle})`}>
                      <line x1="0" y1="-38" x2="0" y2="38" stroke="#f8fafc" strokeWidth="2.5" />
                      <line x1="-38" y1="0" x2="38" y2="0" stroke="#f8fafc" strokeWidth="2.5" />
                      <polygon points="3,-36 12,-36 9,-8 3,-8" fill="#38bdf8" opacity="0.9" />
                      <polygon points="-3,36 -12,36 -9,8 -3,8" fill="#38bdf8" opacity="0.9" />
                      <polygon points="36,3 36,12 8,9 8,3" fill="#38bdf8" opacity="0.9" />
                      <polygon points="-36,-3 -36,-12 -8,-9 -8,-3" fill="#38bdf8" opacity="0.9" />
                    </g>
                  </g>

                  {/* =================================================================== */}
                  {/* REALISTIC & SCIENTIFIC CROP RENDERING BY CROP TYPE                  */}
                  {/* 1. Apple Trees  2. Wheat  3. Corn  4. Grapes                        */}
                  {/* =================================================================== */}
                  {cropType === 'Apple Trees' ? (
                    /* 🍎 APPLE TREES (Malus domestica) — Orchard Rows with Blossoms, Apples, Sunscald & Windfall */
                    <g>
                      {[
                        { baseY: 282, count: 5, baseScale: 0.72, xOffset: 68, span: 470 },
                        { baseY: 348, count: 4, baseScale: 1.05, xOffset: 95, span: 440 },
                      ].map((row, rIdx) => (
                        <g key={rIdx}>
                          {Array.from({ length: row.count }).map((_, tIdx) => {
                            const tx = row.xOffset + tIdx * (row.span / Math.max(1, row.count - 1));
                            const ty = row.baseY;
                            const windSway = Math.min(18, effectiveWind * 0.45) + Math.sin(animTime * 0.0028 * (effectiveWind * 0.4 + 1) + tIdx + rIdx) * (1.2 + effectiveWind * 0.22);
                            const wiltFactor = localFarmTelemetry.leafWilt / 55;
                            const treeScale = row.baseScale * (0.72 + (manualGrowthStage - 1) * 0.14) * (currentFarmCondition === 'wildfire' ? 0.85 : 1);
                            const trunkColor = currentFarmCondition === 'wildfire' ? '#1c1917' : currentFarmCondition === 'frost' ? '#64748b' : '#5c3a21';
                            const leafColor =
                              currentFarmCondition === 'wildfire'
                                ? '#292524'
                                : currentFarmCondition === 'frost'
                                ? '#94a3b8'
                                : currentFarmCondition === 'drought'
                                ? '#ca8a04'
                                : currentFarmCondition === 'flooded'
                                ? '#4d7c0f'
                                : '#15803d';
                            const leafHighlight =
                              currentFarmCondition === 'wildfire'
                                ? '#44403c'
                                : currentFarmCondition === 'frost'
                                ? '#cbd5e1'
                                : currentFarmCondition === 'drought'
                                ? '#eab308'
                                : '#22c55e';

                            return (
                              <g key={tIdx} transform={`translate(${tx}, ${ty}) scale(${treeScale})`}>
                                {/* Ground Root Shadow */}
                                <ellipse cx="0" cy="2" rx="22" ry="5" fill="#0f172a" opacity="0.35" />

                                {/* Fallen Windfall Apples on Soil when Gale Winds >= 14 m/s */}
                                {localFarmTelemetry.appleWindfallCount > 0 && (
                                  <g>
                                    {Array.from({ length: Math.min(3, localFarmTelemetry.appleWindfallCount) }).map((_, wIdx) => (
                                      <circle
                                        key={wIdx}
                                        cx={12 + wIdx * 9}
                                        cy={3 + (wIdx % 2) * 3}
                                        r="3.2"
                                        fill="#dc2626"
                                        stroke="#7f1d1d"
                                        strokeWidth="0.6"
                                      />
                                    ))}
                                  </g>
                                )}

                                {/* Woody Trunk & Primary Scaffold Boughs */}
                                <path d="M-5,0 L-3,-36 L-18,-56 M3,-36 L19,-54 M0,-38 L0,-62" stroke={trunkColor} strokeWidth="6" strokeLinecap="round" fill="none" />
                                <rect x="-5" y="-36" width="10" height="36" fill={trunkColor} rx="2" />

                                {/* Swaying Canopy Crown */}
                                <g transform={`translate(0, -36) rotate(${windSway}) translate(0, 36)`}>
                                  {manualGrowthStage === 1 ? (
                                    /* Stage 1: Young Sapling Shoot Leaves */
                                    <g>
                                      <ellipse cx="-10" cy="-54" rx="10" ry="7" fill={leafColor} />
                                      <ellipse cx="10" cy="-52" rx="10" ry="7" fill={leafHighlight} />
                                      <ellipse cx="0" cy="-64" rx="11" ry="8" fill={leafColor} />
                                    </g>
                                  ) : (
                                    /* Stage 2-4: Full Layered Orchard Canopy */
                                    <g transform={`translate(0, ${wiltFactor * 4})`}>
                                      <ellipse cx="-22" cy="-56" rx="20" ry={16 - wiltFactor * 3} fill={leafColor} />
                                      <ellipse cx="22" cy="-54" rx="20" ry={16 - wiltFactor * 3} fill={leafColor} />
                                      <ellipse cx="0" cy="-70" rx="25" ry={19 - wiltFactor * 3} fill={leafHighlight} opacity="0.92" />
                                      <ellipse cx="-8" cy="-50" rx="18" ry="14" fill={leafHighlight} opacity="0.75" />
                                      <ellipse cx="10" cy="-48" rx="17" ry="13" fill={leafColor} opacity="0.88" />
                                    </g>
                                  )}

                                  {/* Stage 3: Spring Apple Blossoms (Turn Frost-Browned if T <= 0°C) */}
                                  {manualGrowthStage === 3 && currentFarmCondition !== 'wildfire' && (
                                    <g>
                                      {[
                                        { bx: -18, by: -58 }, { bx: 4, by: -74 }, { bx: 18, by: -55 },
                                        { bx: -6, by: -52 }, { bx: 12, by: -66 },
                                      ].map((bl, bIdx) => (
                                        <g key={bIdx} transform={`translate(${bl.bx}, ${bl.by})`}>
                                          <circle cx="0" cy="0" r="3.4" fill={currentFarmCondition === 'frost' ? '#78716c' : '#fbcfe8'} />
                                          <circle cx="0" cy="0" r="1.4" fill={currentFarmCondition === 'frost' ? '#44403c' : '#fef08a'} />
                                        </g>
                                      ))}
                                    </g>
                                  )}

                                  {/* Stage 4: Mature Apples (Show Sunscald >33°C, Frost Freeze <=0°C) */}
                                  {manualGrowthStage === 4 && currentFarmCondition !== 'wildfire' && (
                                    <g>
                                      {[
                                        { ax: -20, ay: -54 }, { ax: -6, ay: -70 }, { ax: 11, ay: -66 },
                                        { ax: 22, ay: -52 }, { ax: 2, ay: -48 }, { ax: -12, ay: -46 },
                                      ].map((ap, aIdx) => (
                                        <g key={aIdx} transform={`translate(${ap.ax}, ${ap.ay})`}>
                                          <circle
                                            cx="0"
                                            cy="0"
                                            r={currentFarmCondition === 'drought' ? 3.2 : 4.4}
                                            fill={
                                              currentFarmCondition === 'frost'
                                                ? '#94a3b8'
                                                : currentFarmCondition === 'drought'
                                                ? '#b91c1c'
                                                : '#dc2626'
                                            }
                                          />
                                          {/* Sunscald Necrosis Patch when T >= 33°C */}
                                          {localFarmTelemetry.appleSunscaldSeverity > 0 && (
                                            <circle cx="1.2" cy="-1" r="2" fill="#78350f" opacity={localFarmTelemetry.appleSunscaldSeverity * 0.9} />
                                          )}
                                          {/* Glossy Highlight */}
                                          <circle cx="-1.4" cy="-1.5" r="1.1" fill="#fca5a5" opacity="0.8" />
                                        </g>
                                      ))}
                                    </g>
                                  )}

                                  {/* Fungal Apple Scab Spots in High Humidity Flooded Mode */}
                                  {currentFarmCondition === 'flooded' && (
                                    <g fill="#3f2e18" opacity="0.75">
                                      <circle cx="-14" cy="-60" r="2.2" />
                                      <circle cx="8" cy="-68" r="2.5" />
                                      <circle cx="16" cy="-50" r="2" />
                                    </g>
                                  )}

                                  {/* Wildfire Canopy Flames */}
                                  {currentFarmCondition === 'wildfire' && (
                                    <g>
                                      <path d="M-14,-48 Q-19,-68 -10,-78 Q-4,-64 -14,-48 Z" fill="#f97316" className="animate-pulse" />
                                      <path d="M8,-50 Q4,-72 14,-82 Q20,-66 8,-50 Z" fill="#ef4444" className="animate-pulse" />
                                      <circle cx="-2" cy="-64" r="4" fill="#fde047" />
                                    </g>
                                  )}
                                </g>
                              </g>
                            );
                          })}
                        </g>
                      ))}
                    </g>
                  ) : cropType === 'Corn' ? (
                    /* 🌽 CORN (Zea mays) — Tall Segmented C4 Stalks, Broad Leaves (Rolling in Drought!), Tassels & Silk Ears */
                    <g>
                      {[
                        { baseY: 278, count: 10, baseScale: 0.68, xOffset: 45 },
                        { baseY: 314, count: 9, baseScale: 0.88, xOffset: 55 },
                        { baseY: 358, count: 8, baseScale: 1.12, xOffset: 65 },
                      ].map((row, rIdx) => (
                        <g key={rIdx}>
                          {Array.from({ length: row.count }).map((_, cIdx) => {
                            const px = row.xOffset + cIdx * (520 / row.count);
                            const py = row.baseY;
                            const deflection = localFarmTelemetry.windDeflection;
                            const wilt = localFarmTelemetry.leafWilt;
                            const harmonicWave = Math.sin(animTime * 0.0032 * (effectiveWind + 1.2) + cIdx * 0.5 + rIdx * 0.4) * (1.8 + effectiveWind * 0.4);
                            const totalRotation = Math.min(62, deflection + harmonicWave);
                            const currentScale = row.baseScale * visualPlantScale;
                            const stalkH = -56 * Math.max(0.65, visualPlantScale);
                            const roll = localFarmTelemetry.cornLeafRollFactor;
                            const leafWidth = Math.max(1.6, 4.2 - roll * 2.6); // Leaves visibly roll tighter under drought!
                            const stalkColor =
                              currentFarmCondition === 'wildfire'
                                ? '#292524'
                                : currentFarmCondition === 'frost'
                                ? '#78716c'
                                : currentFarmCondition === 'drought'
                                ? '#a16207'
                                : currentFarmCondition === 'flooded'
                                ? '#65a30d'
                                : '#15803d';

                            return (
                              <g key={cIdx} transform={`translate(${px}, ${py}) scale(${currentScale}) rotate(${totalRotation})`}>
                                {/* Brace Roots at Soil Collar */}
                                <line x1="0" y1="-4" x2="-5" y2="2" stroke="#713f12" strokeWidth="1.6" />
                                <line x1="0" y1="-4" x2="5" y2="2" stroke="#713f12" strokeWidth="1.6" />

                                {/* Segmented C4 Maize Stalk */}
                                <line x1="0" y1="0" x2={wilt * 0.22} y2={stalkH + wilt * 0.35} stroke={stalkColor} strokeWidth="4.4" strokeLinecap="round" />

                                {/* Lower Broad Arching Leaves (Develop yellow V-chlorosis when Flooded, Roll inward in Drought) */}
                                <path
                                  d={`M0,-14 Q${-18 + roll * 10},${-22 + wilt * 0.4} ${-26 + roll * 16},${-12 + wilt * 0.65}`}
                                  fill="none"
                                  stroke={currentFarmCondition === 'flooded' ? '#eab308' : stalkColor}
                                  strokeWidth={leafWidth}
                                  strokeLinecap="round"
                                />
                                <path
                                  d={`M0,${stalkH * 0.42} Q${19 - roll * 10},${stalkH * 0.52 + wilt * 0.35} ${27 - roll * 15},${stalkH * 0.4 + wilt * 0.55}`}
                                  fill="none"
                                  stroke={stalkColor}
                                  strokeWidth={leafWidth}
                                  strokeLinecap="round"
                                />
                                {manualGrowthStage >= 2 && (
                                  <path
                                    d={`M0,${stalkH * 0.68} Q${-17 + roll * 9},${stalkH * 0.78 + wilt * 0.3} ${-23 + roll * 14},${stalkH * 0.66 + wilt * 0.5}`}
                                    fill="none"
                                    stroke={currentFarmCondition === 'thriving' ? '#22c55e' : stalkColor}
                                    strokeWidth={leafWidth * 0.85}
                                    strokeLinecap="round"
                                  />
                                )}

                                {/* Stage 3-4: Husked Corn Ear with Golden Silk */}
                                {manualGrowthStage >= 3 && currentFarmCondition !== 'wildfire' && (
                                  <g transform={`translate(${2 + wilt * 0.1}, ${stalkH * 0.48}) rotate(22)`}>
                                    <ellipse cx="0" cy="-6" rx={manualGrowthStage === 4 ? 4.2 : 3} ry={manualGrowthStage === 4 ? 9 : 6} fill={currentFarmCondition === 'frost' ? '#94a3b8' : '#eab308'} stroke="#15803d" strokeWidth="1.2" />
                                    <line x1="0" y1="-14" x2="-2" y2="-19" stroke="#fef08a" strokeWidth="1" />
                                    <line x1="0" y1="-14" x2="2" y2="-19" stroke="#fef08a" strokeWidth="1" />
                                  </g>
                                )}

                                {/* Stage 3-4: Apical Pollen Tassel (Blasted Pale White-Tan during Drought Heat!) */}
                                {manualGrowthStage >= 3 && currentFarmCondition !== 'wildfire' && (
                                  <g
                                    transform={`translate(${wilt * 0.22}, ${stalkH + wilt * 0.35})`}
                                    stroke={currentFarmCondition === 'drought' ? '#fef3c7' : currentFarmCondition === 'frost' ? '#cbd5e1' : '#facc15'}
                                    strokeWidth="1.3"
                                    strokeLinecap="round"
                                  >
                                    <line x1="0" y1="0" x2="0" y2="-13" />
                                    <line x1="0" y1="-4" x2="-6" y2="-11" />
                                    <line x1="0" y1="-4" x2="6" y2="-11" />
                                    <line x1="0" y1="-7" x2="-4" y2="-14" />
                                    <line x1="0" y1="-7" x2="4" y2="-14" />
                                  </g>
                                )}

                                {/* Wildfire Flames on Maize */}
                                {currentFarmCondition === 'wildfire' && (
                                  <g transform={`translate(${wilt * 0.22}, ${stalkH + wilt * 0.35})`}>
                                    <path d="M0,2 Q-6,-10 0,-20 Q6,-10 0,2 Z" fill="#f97316" className="animate-pulse" />
                                    <circle cx="0" cy="-7" r="3.5" fill="#fde047" />
                                  </g>
                                )}
                              </g>
                            );
                          })}
                        </g>
                      ))}
                    </g>
                  ) : cropType === 'Grapes' ? (
                    /* 🍇 GRAPES (Vitis vinifera) — Vineyard Trellis Posts, Catch Wires, Woody Cordons, Leaves & Berry Clusters */
                    <g>
                      {[
                        { baseY: 282, count: 6, baseScale: 0.72, xOffset: 55, span: 510 },
                        { baseY: 320, count: 5, baseScale: 0.92, xOffset: 62, span: 500 },
                        { baseY: 364, count: 4, baseScale: 1.15, xOffset: 75, span: 480 },
                      ].map((row, rIdx) => {
                        const postLeft = row.xOffset - 18;
                        const postRight = row.xOffset + row.span + 18;
                        const wireY1 = row.baseY - 22 * row.baseScale;
                        const wireY2 = row.baseY - 38 * row.baseScale;

                        return (
                          <g key={rIdx}>
                            {/* Wooden Trellis End-Posts & Galvanized Catch Wires */}
                            <rect x={postLeft - 3} y={row.baseY - 46 * row.baseScale} width="6" height={46 * row.baseScale} fill="#5c3a21" stroke="#3f2612" strokeWidth="1" />
                            <rect x={postRight - 3} y={row.baseY - 46 * row.baseScale} width="6" height={46 * row.baseScale} fill="#5c3a21" stroke="#3f2612" strokeWidth="1" />
                            <line x1={postLeft} y1={wireY1} x2={postRight} y2={wireY1} stroke="#94a3b8" strokeWidth="1.2" opacity="0.7" />
                            <line x1={postLeft} y1={wireY2} x2={postRight} y2={wireY2} stroke="#94a3b8" strokeWidth="1" opacity="0.55" />

                            {Array.from({ length: row.count }).map((_, vIdx) => {
                              const vx = row.xOffset + vIdx * (row.span / Math.max(1, row.count - 1));
                              const vy = row.baseY;
                              const windWhip = Math.min(18, effectiveWind * 0.45) + Math.sin(animTime * 0.0035 * (effectiveWind * 0.5 + 1) + vIdx + rIdx) * (1.2 + effectiveWind * 0.25);
                              const wilt = localFarmTelemetry.leafWilt * 0.2;
                              const trunkCol = currentFarmCondition === 'wildfire' ? '#1c1917' : '#78350f';
                              const vineLeafCol =
                                currentFarmCondition === 'wildfire'
                                  ? '#292524'
                                  : currentFarmCondition === 'frost'
                                  ? '#64748b'
                                  : currentFarmCondition === 'drought'
                                  ? '#a16207'
                                  : currentFarmCondition === 'flooded'
                                  ? '#4d7c0f'
                                  : '#16a34a';

                              return (
                                <g key={vIdx} transform={`translate(${vx}, ${vy}) scale(${row.baseScale})`}>
                                  {/* Gnarled Grapevine Trunk & Horizontal Fruiting Cordons */}
                                  <path d="M0,0 Q-3,-12 0,-22 M-24,-22 L24,-22" stroke={trunkCol} strokeWidth="4" strokeLinecap="round" fill="none" />

                                  {/* Vine Shoots & Leaves along Catch Wire */}
                                  <g transform={`rotate(${windWhip * 0.45}, 0, -22)`}>
                                    {manualGrowthStage === 1 ? (
                                      /* Stage 1: Budbreak Green Shoots */
                                      <g fill="#22c55e">
                                        <circle cx="-14" cy="-24" r="3" />
                                        <circle cx="0" cy="-25" r="3.2" />
                                        <circle cx="14" cy="-24" r="3" />
                                      </g>
                                    ) : (
                                      /* Stage 2-4: Lobed Grape Canopy + Curling Tendrils */
                                      <g transform={`translate(0, ${wilt})`}>
                                        <path d="M-18,-22 Q-20,-36 -14,-42 M0,-22 Q2,-38 6,-44 M18,-22 Q20,-36 16,-42" stroke={vineLeafCol} strokeWidth="2.2" fill="none" />
                                        <circle cx="-18" cy="-32" r="8" fill={vineLeafCol} />
                                        <circle cx="-6" cy="-36" r="9" fill={currentFarmCondition === 'thriving' ? '#22c55e' : vineLeafCol} />
                                        <circle cx="8" cy="-35" r="9" fill={vineLeafCol} />
                                        <circle cx="19" cy="-31" r="7.5" fill={currentFarmCondition === 'thriving' ? '#22c55e' : vineLeafCol} />
                                      </g>
                                    )}

                                    {/* Stage 3-4: Conical Hanging Grape Clusters */}
                                    {manualGrowthStage >= 3 && currentFarmCondition !== 'wildfire' && (
                                      <g>
                                        {[-13, 11].map((gx, gIdx) => {
                                          const berryRadius = currentFarmCondition === 'drought' ? 2.1 : manualGrowthStage === 4 ? 3.1 : 2.3;
                                          const berryColor =
                                            currentFarmCondition === 'frost'
                                              ? '#475569'
                                              : manualGrowthStage === 3
                                              ? '#84cc16'
                                              : currentFarmCondition === 'drought'
                                              ? '#581c87'
                                              : '#7e22ce';
                                          return (
                                            <g key={gIdx} transform={`translate(${gx}, ${-18 + wilt})`}>
                                              <circle cx="-2.5" cy="2" r={berryRadius} fill={berryColor} />
                                              <circle cx="2.5" cy="2" r={berryRadius} fill={berryColor} />
                                              <circle cx="0" cy="5.5" r={berryRadius} fill="#9333ea" opacity={currentFarmCondition === 'frost' ? 0.4 : 0.95} />
                                              <circle cx="0" cy="9" r={berryRadius * 0.85} fill={berryColor} />
                                              {/* Powdery Mildew / Botrytis Gray Mold Spots in High Humidity! */}
                                              {localFarmTelemetry.grapeMoldSeverity > 0 && (
                                                <g fill="#cbd5e1" opacity={localFarmTelemetry.grapeMoldSeverity * 0.9}>
                                                  <circle cx="-1.5" cy="3" r="1.5" />
                                                  <circle cx="1.5" cy="6" r="1.7" />
                                                </g>
                                              )}
                                            </g>
                                          );
                                        })}
                                      </g>
                                    )}

                                    {/* Wildfire Vineyard Scorch */}
                                    {currentFarmCondition === 'wildfire' && (
                                      <path d="M-8,-22 Q-12,-38 -4,-46 Q4,-36 -8,-22 Z" fill="#f97316" className="animate-pulse" />
                                    )}
                                  </g>
                                </g>
                              );
                            })}
                          </g>
                        );
                      })}
                    </g>
                  ) : (
                    /* 🌾 WHEAT (Triticum aestivum) — Dense Multi-Culm Cereal Field with Mechanical Lodging, Awns & Rust Blight */
                    <g>
                      {[
                        { baseY: 280, count: 16, baseScale: 0.65, xOffset: 25 },
                        { baseY: 310, count: 14, baseScale: 0.85, xOffset: 35 },
                        { baseY: 345, count: 12, baseScale: 1.05, xOffset: 50 },
                        { baseY: 382, count: 10, baseScale: 1.25, xOffset: 65 },
                      ].map((row, rIdx) => (
                        <g key={rIdx}>
                          {Array.from({ length: row.count }).map((_, pIdx) => {
                            const px = row.xOffset + pIdx * (560 / row.count);
                            const py = row.baseY;
                            const deflection = localFarmTelemetry.windDeflection;
                            const wilt = localFarmTelemetry.leafWilt;

                            // Harmonic organic wave sways
                            const harmonicWave = Math.sin((animTime * 0.0035 * (effectiveWind + 1.5)) + (pIdx * 0.45) + (rIdx * 0.3)) * (2 + effectiveWind * 0.45);
                            const totalRotation = Math.min(68, deflection + harmonicWave);
                            const isLodged = effectiveWind >= 18;

                            const currentPlantScale = row.baseScale * visualPlantScale;
                            const stemHeight = -42 * visualPlantScale;

                            return (
                              <g
                                key={pIdx}
                                transform={`translate(${px}, ${py}) scale(${currentPlantScale}) rotate(${isLodged ? Math.min(72, totalRotation * 1.1) : totalRotation})`}
                                className="transition-transform duration-200"
                              >
                                {/* Jointed Wheat Culm Stems */}
                                <line
                                  x1="0"
                                  y1="0"
                                  x2={wilt * 0.25}
                                  y2={stemHeight + wilt * 0.45}
                                  stroke={cropFill}
                                  strokeWidth="3.2"
                                  strokeLinecap="round"
                                />
                                <line
                                  x1="-4"
                                  y1="0"
                                  x2={-6 + wilt * 0.22}
                                  y2={stemHeight * 0.85 + wilt * 0.4}
                                  stroke={cropFill}
                                  strokeWidth="2.2"
                                  strokeLinecap="round"
                                  opacity="0.85"
                                />

                                {/* Narrow Flag Leaves */}
                                <path
                                  d={`M0,-14 Q-15,${-22 + wilt * 0.55} ${-22 + wilt * 0.25},${-12 + wilt * 0.65}`}
                                  fill="none"
                                  stroke={cropFill}
                                  strokeWidth="2.4"
                                  strokeLinecap="round"
                                />
                                <path
                                  d={`M0,${stemHeight * 0.55} Q16,${stemHeight * 0.68 + wilt * 0.4} ${22 + deflection * 0.2},${stemHeight * 0.52 + wilt * 0.55}`}
                                  fill="none"
                                  stroke={cropFill}
                                  strokeWidth="2.4"
                                  strokeLinecap="round"
                                />

                                {/* Grain Head / Spike (Stage 3-4) or Leaf Tip (Stage 1-2) */}
                                {currentFarmCondition === 'wildfire' ? (
                                  <g transform={`translate(${wilt * 0.25}, ${stemHeight - 4 + wilt * 0.45})`}>
                                    <path d="M0,0 Q-5,-10 0,-18 Q5,-10 0,0 Z" fill="#f97316" className="animate-pulse" />
                                    <circle cx="0" cy="-6" r="3.5" fill="#fde047" />
                                  </g>
                                ) : manualGrowthStage >= 3 ? (
                                  /* Wheat Grain Spike with Nodding Awns (Blight spots when Flooded) */
                                  <g transform={`translate(${wilt * 0.25}, ${stemHeight - 4 + wilt * 0.45})`}>
                                    <ellipse
                                      cx="0"
                                      cy="0"
                                      rx={3.8 * visualPlantScale}
                                      ry={8.2 * visualPlantScale}
                                      fill={
                                        currentFarmCondition === 'frost'
                                          ? '#94a3b8'
                                          : currentFarmCondition === 'flooded'
                                          ? '#a3a380'
                                          : currentFarmCondition === 'thriving'
                                          ? '#eab308'
                                          : '#ca8a04'
                                      }
                                    />
                                    {/* Fusarium Blight Specks when Saturated */}
                                    {currentFarmCondition === 'flooded' && (
                                      <circle cx="0" cy="-1" r="1.8" fill="#fb7185" opacity="0.85" />
                                    )}
                                    <line x1="0" y1="-7" x2="-4" y2="-18" stroke="#fde047" strokeWidth="1.1" />
                                    <line x1="0" y1="-7" x2="0" y2="-20" stroke="#fde047" strokeWidth="1.1" />
                                    <line x1="0" y1="-7" x2="4" y2="-18" stroke="#fde047" strokeWidth="1.1" />
                                  </g>
                                ) : null}
                              </g>
                            );
                          })}
                        </g>
                      ))}
                    </g>
                  )}
                  </svg>
                  <FarmAnomalyParticleOverlay
                    evaporationIntensity={localFarmTelemetry.evaporationIntensity}
                    evapRateMmDay={localFarmTelemetry.evapRateMmDay}
                    frostStressIndex={localFarmTelemetry.frostStressIndex}
                    tempAnomalyC={localFarmTelemetry.effectiveTempAnomalyC}
                    soilMoisturePct={localFarmTelemetry.soilMoisturePct}
                    soilState={localFarmTelemetry.soilState}
                    windSpeedMs={effectiveWind}
                    irrigationActive={irrigationActive}
                    viewMode={viewMode}
                    overlayMode={particleOverlayMode}
                  />
                </>
              ) : (
                /* =================================================================== */
                /* ❄️ POLAR CRYOSPHERE: PHOTOREALISTIC GLACIAL ICE SHELF & ATMOSPHERE */
                /* =================================================================== */
                <svg
                  viewBox="0 0 640 400"
                  className="w-full h-full select-none pointer-events-none"
                  preserveAspectRatio="xMidYMid slice"
                >
                  <defs>
                    {/* Sky Atmospheric Gradients */}
                    <linearGradient id="polarSkyGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                      {viewMode === 'night' || localPolarTelemetry.condition === 'deep_freeze' ? (
                        <>
                          <stop offset="0%" stopColor="#020617" />
                          <stop offset="40%" stopColor="#0f172a" />
                          <stop offset="75%" stopColor="#072227" />
                          <stop offset="100%" stopColor="#022c22" />
                        </>
                      ) : localPolarTelemetry.condition === 'blizzard_storm' ? (
                        <>
                          <stop offset="0%" stopColor="#1e293b" />
                          <stop offset="50%" stopColor="#334155" />
                          <stop offset="85%" stopColor="#64748b" />
                          <stop offset="100%" stopColor="#cbd5e1" />
                        </>
                      ) : localPolarTelemetry.condition === 'polar_heatwave' ? (
                        <>
                          <stop offset="0%" stopColor="#0369a1" />
                          <stop offset="45%" stopColor="#38bdf8" />
                          <stop offset="80%" stopColor="#bae6fd" />
                          <stop offset="100%" stopColor="#f0f9ff" />
                        </>
                      ) : (
                        <>
                          <stop offset="0%" stopColor="#082f49" />
                          <stop offset="35%" stopColor="#0284c7" />
                          <stop offset="70%" stopColor="#7dd3fc" />
                          <stop offset="100%" stopColor="#f0f9ff" />
                        </>
                      )}
                    </linearGradient>

                    {/* Aurora Borealis Multi-Stop Emission Gradients */}
                    <linearGradient id="auroraCurtainA" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#10b981" stopOpacity="0.85" />
                      <stop offset="35%" stopColor="#06b6d4" stopOpacity="0.9" />
                      <stop offset="70%" stopColor="#8b5cf6" stopOpacity="0.85" />
                      <stop offset="100%" stopColor="#ec4899" stopOpacity="0.7" />
                    </linearGradient>
                    <linearGradient id="auroraCurtainB" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.75" />
                      <stop offset="45%" stopColor="#10b981" stopOpacity="0.85" />
                      <stop offset="80%" stopColor="#a855f7" stopOpacity="0.8" />
                      <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.6" />
                    </linearGradient>

                    {/* Sun Dog & Halo Gradients */}
                    <radialGradient id="sunHaloGrad" cx="50%" cy="50%" r="50%">
                      <stop offset="75%" stopColor="#bae6fd" stopOpacity="0" />
                      <stop offset="88%" stopColor="#fef08a" stopOpacity="0.55" />
                      <stop offset="94%" stopColor="#f43f5e" stopOpacity="0.35" />
                      <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
                    </radialGradient>
                    <linearGradient id="sunPillarGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="#fef08a" stopOpacity="0" />
                      <stop offset="50%" stopColor="#fef08a" stopOpacity="0.6" />
                      <stop offset="100%" stopColor="#fef08a" stopOpacity="0" />
                    </linearGradient>

                    {/* Glacial Ice & Crevasse Shading Gradients */}
                    <linearGradient id="iceShelfGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="#ffffff" />
                      <stop offset="25%" stopColor="#f1f5f9" />
                      <stop offset="65%" stopColor="#bae6fd" />
                      <stop offset="90%" stopColor="#38bdf8" />
                      <stop offset="100%" stopColor="#0284c7" />
                    </linearGradient>
                    <linearGradient id="iceCliffFaceGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="#bae6fd" />
                      <stop offset="30%" stopColor="#38bdf8" />
                      <stop offset="75%" stopColor="#0284c7" />
                      <stop offset="100%" stopColor="#0369a1" />
                    </linearGradient>
                    <linearGradient id="rayleighCrevasseGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#082f49" />
                      <stop offset="45%" stopColor="#00f0ff" stopOpacity="0.95" />
                      <stop offset="100%" stopColor="#0284c7" />
                    </linearGradient>

                    {/* Sub-Polar Ocean Gradient */}
                    <linearGradient id="oceanDeepGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor={currentPolarCondition === 'polar_heatwave' ? '#0369a1' : '#0284c7'} />
                      <stop offset="35%" stopColor="#075985" />
                      <stop offset="75%" stopColor="#0c4a6e" />
                      <stop offset="100%" stopColor="#082f49" />
                    </linearGradient>

                    {/* Pristine Arctic Glacial Shelf & Fast-Ice Gradient (Zero Brown Land) */}
                    <linearGradient id="polarFastIceGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="#ffffff" />
                      <stop offset="25%" stopColor="#f1f5f9" />
                      <stop offset="55%" stopColor="#e0f2fe" />
                      <stop offset="85%" stopColor="#bae6fd" />
                      <stop offset="100%" stopColor="#38bdf8" />
                    </linearGradient>

                    {/* Cerulean Supraglacial Melt Lake Gradient */}
                    <radialGradient id="meltLakeGrad" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.95" />
                      <stop offset="60%" stopColor="#0284c7" stopOpacity="0.85" />
                      <stop offset="100%" stopColor="#0369a1" stopOpacity="0.9" />
                    </radialGradient>

                    {/* Arctic Freezing Sea Smoke Fog Gradient (Responsive to Humidity) */}
                    <linearGradient id="seaSmokeGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
                      <stop offset="45%" stopColor="#f0f9ff" stopOpacity="0.7" />
                      <stop offset="85%" stopColor="#e0f2fe" stopOpacity="0.85" />
                      <stop offset="100%" stopColor="#bae6fd" stopOpacity="0" />
                    </linearGradient>

                    {/* Authentic Igloo Snow Block Dome Gradient */}
                    <linearGradient id="iglooSnowGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="#ffffff" />
                      <stop offset="35%" stopColor="#f8fafc" />
                      <stop offset="70%" stopColor="#e2e8f0" />
                      <stop offset="100%" stopColor="#cbd5e1" />
                    </linearGradient>

                    {/* Polar Stratocumulus & Marine Brightening Cloud Gradient */}
                    <linearGradient id="polarCloudGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                      {viewMode === 'thermal' ? (
                        <>
                          <stop offset="0%" stopColor="#c4b5fd" stopOpacity="0.88" />
                          <stop offset="100%" stopColor="#4c1d95" stopOpacity="0.72" />
                        </>
                      ) : viewMode === 'moisture' ? (
                        <>
                          <stop offset="0%" stopColor="#67e8f9" stopOpacity="0.92" />
                          <stop offset="100%" stopColor="#0891b2" stopOpacity="0.78" />
                        </>
                      ) : localPolarTelemetry.condition === 'blizzard_storm' ? (
                        <>
                          <stop offset="0%" stopColor="#cbd5e1" stopOpacity="0.94" />
                          <stop offset="60%" stopColor="#64748b" stopOpacity="0.92" />
                          <stop offset="100%" stopColor="#334155" stopOpacity="0.9" />
                        </>
                      ) : viewMode === 'night' || localPolarTelemetry.condition === 'deep_freeze' ? (
                        <>
                          <stop offset="0%" stopColor="#94a3b8" stopOpacity="0.72" />
                          <stop offset="70%" stopColor="#334155" stopOpacity="0.65" />
                          <stop offset="100%" stopColor="#10b981" stopOpacity="0.38" />
                        </>
                      ) : albedoBoosterActive ? (
                        <>
                          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.98" />
                          <stop offset="100%" stopColor="#e0f2fe" stopOpacity="0.94" />
                        </>
                      ) : (
                        <>
                          <stop offset="0%" stopColor="#f8fafc" stopOpacity="0.92" />
                          <stop offset="65%" stopColor="#cbd5e1" stopOpacity="0.85" />
                          <stop offset="100%" stopColor="#94a3b8" stopOpacity="0.75" />
                        </>
                      )}
                    </linearGradient>
                  </defs>

                  {/* Sky Base */}
                  <rect x="0" y="0" width="640" height="400" fill="url(#polarSkyGrad)" />

                  {/* Polar Stratocumulus & Lenticular Fjord Clouds (Reactive to Humidity, Wind & Albedo Booster) */}
                  <g>
                    {[
                      { baseX: 45, y: 36, scale: 1.1, speed: 0.012, threshold: 0.08 },
                      { baseX: 215, y: 58, scale: 0.92, speed: 0.015, threshold: 0.22 },
                      { baseX: 375, y: 30, scale: 1.22, speed: 0.01, threshold: 0.34 },
                      { baseX: 525, y: 66, scale: 0.96, speed: 0.014, threshold: 0.48 },
                      { baseX: 135, y: 84, scale: 0.85, speed: 0.017, threshold: 0.62 },
                      { baseX: 310, y: 80, scale: 1.15, speed: 0.013, threshold: 0.74 },
                    ].map((cld, cIdx) => {
                      const cover = localPolarTelemetry.cloudCoverFraction;
                      if (cover < cld.threshold && !albedoBoosterActive) return null;
                      const driftSpeed = Math.max(0.6, windSpeed * 0.55 + 0.8);
                      const cx = ((cld.baseX + animTime * cld.speed * driftSpeed) % 760) - 80;
                      const cy = cld.y + Math.sin(animTime * 0.001 + cIdx) * 1.5;
                      const cloudOpacity = albedoBoosterActive
                        ? 0.92
                        : Math.min(0.95, Math.max(0.28, (cover - cld.threshold + 0.28) * 1.2));

                      return (
                        <g key={cIdx} transform={`translate(${cx}, ${cy}) scale(${cld.scale})`} opacity={cloudOpacity}>
                          {/* Layered Arctic Stratocumulus & Lenticular Deck */}
                          <ellipse cx="0" cy="7" rx="38" ry="10" fill="url(#polarCloudGrad)" />
                          <circle cx="-18" cy="1" r="13" fill="url(#polarCloudGrad)" />
                          <circle cx="-1" cy="-4" r="16" fill="url(#polarCloudGrad)" />
                          <circle cx="18" cy="1" r="12" fill="url(#polarCloudGrad)" />
                          {albedoBoosterActive && (
                            <ellipse cx="0" cy="-1" rx="34" ry="8" fill="#ffffff" opacity="0.45" />
                          )}
                        </g>
                      );
                    })}
                  </g>

                  {/* Polar Cloud Snowfall / Sleet Precipitation */}
                  {humidity >= 60 && (
                    <g opacity={Math.min(0.9, (humidity - 55) / 40)}>
                      {temperature <= 2 ? (
                        <g fill="#ffffff">
                          {Array.from({ length: localPolarTelemetry.condition === 'blizzard_storm' ? 32 : 18 }).map((_, sIdx) => {
                            const snowProg = (animTime * (0.0006 + windSpeed * 0.00004) + sIdx * 0.14) % 1;
                            const sx = ((sIdx * 24 + animTime * (0.04 + windSpeed * 0.025)) % 660) - 10;
                            const sy = 52 + snowProg * 280;
                            return <circle key={sIdx} cx={sx} cy={sy} r={1.3 + (sIdx % 3) * 0.5} />;
                          })}
                        </g>
                      ) : (
                        <g stroke="#bae6fd" strokeWidth="1.1" strokeLinecap="round">
                          {Array.from({ length: 20 }).map((_, rIdx) => {
                            const sleetProg = (animTime * 0.002 + rIdx * 0.17) % 1;
                            const rx = ((rIdx * 34 + animTime * 0.05) % 650);
                            const ry = 60 + sleetProg * 240;
                            return <line key={rIdx} x1={rx} y1={ry} x2={rx + windSpeed * 0.18} y2={ry + 9} />;
                          })}
                        </g>
                      )}
                    </g>
                  )}

                  {/* Atmospheric Sun Dog & Parhelia (Visible when daytime & below freezing) */}
                  {viewMode !== 'night' && localPolarTelemetry.condition !== 'deep_freeze' && localPolarTelemetry.condition !== 'blizzard_storm' && (
                    <g>
                      {/* Vertical Sun Pillar */}
                      <rect x="477" y="30" width="6" height="95" fill="url(#sunPillarGrad)" />
                      {/* Low Arctic Sun */}
                      <circle cx="480" cy="95" r="16" fill="#fffbeb" stroke="#fef08a" strokeWidth="2" />
                      {/* 22° Optical Ice Crystal Halo Ring */}
                      <circle cx="480" cy="95" r="66" fill="url(#sunHaloGrad)" stroke="#bae6fd" strokeWidth="1.5" strokeDasharray="5 3" opacity="0.55" />
                      {/* Left Parhelion (Sun Dog) */}
                      <ellipse cx="414" cy="95" rx="7" ry="12" fill="#fed7aa" opacity="0.75" className="animate-pulse" />
                      {/* Right Parhelion (Sun Dog) */}
                      <ellipse cx="546" cy="95" rx="7" ry="12" fill="#fed7aa" opacity="0.75" className="animate-pulse" />
                    </g>
                  )}

                  {/* Shimmering Diamond Dust Micro-Crystals (Sub-Zero Atmospheric Phenomenon) */}
                  {temperature <= -5 && (
                    <g opacity="0.75">
                      {[
                        { x: 75, y: 85, s: 2.5 },
                        { x: 135, y: 120, s: 3 },
                        { x: 215, y: 70, s: 2 },
                        { x: 310, y: 95, s: 3.5 },
                        { x: 395, y: 65, s: 2.2 },
                        { x: 440, y: 135, s: 3 },
                        { x: 520, y: 75, s: 2.8 },
                        { x: 590, y: 110, s: 3.2 },
                        { x: 160, y: 45, s: 2.4 },
                        { x: 275, y: 130, s: 2.6 },
                        { x: 350, y: 50, s: 3.4 },
                        { x: 485, y: 40, s: 2 },
                      ].map((c, idx) => {
                        const shimmer = 0.3 + Math.sin(animTime * 0.003 + idx * 1.5) * 0.45;
                        return (
                          <g key={idx} transform={`translate(${c.x}, ${c.y})`} opacity={shimmer}>
                            <polygon points="0,-4 3,0 0,4 -3,0" fill="#ffffff" />
                            <circle cx="0" cy="0" r={c.s * 0.7} fill="#e0f2fe" />
                          </g>
                        );
                      })}
                    </g>
                  )}

                  {/* Magnificent Aurora Borealis Curtains (Night or Deep Freeze $T \le -15^\circ\text{C}$) */}
                  {(viewMode === 'night' || localPolarTelemetry.condition === 'deep_freeze' || temperature <= -18) && (
                    <g opacity="0.8">
                      {/* Curtain Wave 1 (Upper) */}
                      <path
                        d={`M0,45 Q160,${20 + Math.sin(animTime * 0.0012) * 15} 320,55 T640,35 L640,125 Q480,${85 + Math.cos(animTime * 0.0015) * 12} 320,110 T0,105 Z`}
                        fill="url(#auroraCurtainA)"
                        opacity="0.85"
                      />
                      {/* Curtain Wave 2 (Lower Ribbon) */}
                      <path
                        d={`M0,75 Q200,${45 + Math.cos(animTime * 0.001) * 16} 400,85 T640,65 L640,150 Q440,${115 + Math.sin(animTime * 0.0013) * 14} 240,135 T0,120 Z`}
                        fill="url(#auroraCurtainB)"
                        opacity="0.75"
                      />
                      {/* Shimmering Vertical Filament Rays */}
                      {[60, 130, 205, 280, 360, 440, 520, 595].map((rx, idx) => (
                        <line
                          key={idx}
                          x1={rx + Math.sin(animTime * 0.0015 + idx) * 8}
                          y1="40"
                          x2={rx + Math.sin(animTime * 0.0015 + idx) * 8}
                          y2="135"
                          stroke="#a7f3d0"
                          strokeWidth="2.5"
                          opacity={0.4 + Math.sin(animTime * 0.0025 + idx) * 0.35}
                          strokeLinecap="round"
                        />
                      ))}
                    </g>
                  )}

                  {/* Soaring Arctic Kittiwakes (Seabirds flying in wind formation) */}
                  <g opacity="0.85">
                    {[
                      { x: 190, y: 75, s: 0.9 },
                      { x: 215, y: 65, s: 0.8 },
                      { x: 235, y: 80, s: 0.7 },
                      { x: 260, y: 70, s: 0.85 },
                    ].map((b, idx) => {
                      const driftX = (b.x + (animTime * 0.02 * (windSpeed * 0.3 + 1)) + idx * 25) % 680 - 40;
                      const driftY = b.y + Math.sin(animTime * 0.002 + idx) * 4;
                      return (
                        <path
                          key={idx}
                          d={`M${driftX - 7 * b.s},${driftY + 2} Q${driftX - 2 * b.s},${driftY - 4 * b.s} ${driftX},${driftY} Q${driftX + 2 * b.s},${driftY - 4 * b.s} ${driftX + 7 * b.s},${driftY + 2}`}
                          fill="none"
                          stroke="#f8fafc"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                        />
                      );
                    })}
                  </g>

                  {/* =================================================================== */}
                  {/* TIER 1: DISTANT ARCTIC FJORD CREST (Sweeping Glaciated Horizon)     */}
                  {/* Replaced triangular pyramids with organic coastal fjord morphology */}
                  {/* =================================================================== */}
                  <g>
                    {/* Far Distant Fjord Wall (Continuous rolling atmospheric massif) */}
                    <path
                      d="M0,215 L35,188 L85,198 L145,160 L210,185 L275,152 L340,172 L420,146 L490,168 L565,150 L640,168 L640,240 L0,240 Z"
                      fill="#475569"
                      opacity="0.55"
                    />
                    {/* High Alpine Snow Caps & Ice Fields along distant crest */}
                    <path
                      d="M125,170 L145,160 L170,175 L210,185 L180,188 L140,178 Z"
                      fill="#e2e8f0"
                      opacity="0.75"
                    />
                    <path
                      d="M255,162 L275,152 L310,165 L340,172 L300,174 L270,166 Z"
                      fill="#e2e8f0"
                      opacity="0.75"
                    />
                    <path
                      d="M395,156 L420,146 L455,160 L490,168 L445,170 L410,162 Z"
                      fill="#e2e8f0"
                      opacity="0.75"
                    />
                  </g>

                  {/* =================================================================== */}
                  {/* TIER 2: RUGGED ARCTIC FJORD MASSIFS, CIRQUE GLACIERS & SEA CLIFFS   */}
                  {/* Asymmetrical alpine massifs, hanging bowl glaciers, and rock buttresses */}
                  {/* =================================================================== */}
                  <g>
                    {/* --- MASSIF 1: WESTERN FJORD ESCARPMENT & TABLELAND (x: 0 to 200) --- */}
                    {/* Main Dark Basalt Massif Shoulder */}
                    <path
                      d="M0,235 L0,178 L35,174 L75,142 L115,150 L155,182 L205,235 Z"
                      fill="#1e293b"
                    />
                    {/* West Alpine Ice Cap & Fluted Snow Apron */}
                    <path
                      d="M0,178 L35,174 L75,142 L95,146 L65,178 L20,182 L0,185 Z"
                      fill="#f8fafc"
                      opacity="0.95"
                    />
                    {/* Hanging Snow Couloirs running down into glacier */}
                    <path d="M75,142 L68,172 L55,200 L40,230" stroke="#bae6fd" strokeWidth="2.5" fill="none" opacity="0.85" />
                    <path d="M95,146 L90,175 L80,215" stroke="#bae6fd" strokeWidth="1.8" fill="none" opacity="0.8" />
                    <path d="M115,150 L125,185 L145,225" stroke="#334155" strokeWidth="2" fill="none" opacity="0.6" />

                    {/* --- MASSIF 2: CENTRAL GLACIAL CIRQUE & ASYMMETRIC HORN (x: 180 to 420) --- */}
                    {/* Natural scooped bowl amphitheater nestled high in the mountain wall */}
                    <path
                      d="M175,235 L205,175 L245,118 L285,158 L330,132 L380,185 L420,235 Z"
                      fill="#334155"
                    />
                    {/* Shaded Precipice Facet (North-facing shadow) */}
                    <path
                      d="M245,118 L285,158 L330,132 L345,175 L300,195 L260,185 L245,118 Z"
                      fill="#1e293b"
                      opacity="0.95"
                    />
                    {/* Perennial Cirque Bowl Glacier (Curved amphitheater of blue glacial ice) */}
                    <path
                      d="M245,118 L220,155 L215,190 L260,185 L285,158 Z"
                      fill="#f8fafc"
                    />
                    <path
                      d="M228,152 Q245,165 272,156 Q255,178 230,174 Z"
                      fill="#bae6fd"
                      opacity="0.85"
                    />
                    {/* Knife-Edge Arête Ridge Line */}
                    <line x1="245" y1="118" x2="260" y2="185" stroke="#93c5fd" strokeWidth="2" opacity="0.8" />
                    <line x1="330" y1="132" x2="345" y2="195" stroke="#93c5fd" strokeWidth="1.8" opacity="0.7" />

                    {/* --- MASSIF 3: EASTERN FJORD BUTTRESS & STEPPED SEA CLIFFS (x: 390 to 640) --- */}
                    {/* Horizontal stepped volcanic strata terraces dropping into fjord */}
                    <path
                      d="M385,235 L425,168 L475,138 L545,148 L605,135 L640,150 L640,235 Z"
                      fill="#1e293b"
                    />
                    {/* Layered Basalt Terrace Steps */}
                    <path
                      d="M475,138 L545,148 L530,165 L460,155 Z"
                      fill="#334155"
                    />
                    <path
                      d="M545,148 L605,135 L640,150 L640,165 L590,155 L530,165 Z"
                      fill="#f8fafc"
                      opacity="0.9"
                    />
                    {/* Terrace Snow Ledges & Ice Aprons */}
                    <path
                      d="M425,168 L475,138 L495,144 L445,175 Z"
                      fill="#f8fafc"
                      opacity="0.95"
                    />
                    {/* Geological Horizontal Strata Lines (Natural layered rock) */}
                    <line x1="435" y1="185" x2="525" y2="178" stroke="#0f172a" strokeWidth="1.8" opacity="0.7" />
                    <line x1="450" y1="188" x2="520" y2="182" stroke="#bae6fd" strokeWidth="1.2" opacity="0.6" />
                    <line x1="535" y1="172" x2="630" y2="168" stroke="#0f172a" strokeWidth="1.8" opacity="0.7" />
                    <line x1="545" y1="175" x2="625" y2="171" stroke="#bae6fd" strokeWidth="1.2" opacity="0.6" />
                    <line x1="470" y1="205" x2="590" y2="200" stroke="#0f172a" strokeWidth="2" opacity="0.6" />
                  </g>

                  {/* DYNAMIC ARCTIC OCEAN (Rises dynamically up to 36px with rising temperature) */}
                  <rect x="0" y={polarSeaWaterY} width="640" height={400 - polarSeaWaterY} fill="url(#oceanDeepGrad)" />

                  {/* Dynamic Sea Level Waterline & Wind-Driven Wave Crests */}
                  <g>
                    {/* Animated Surface Wave Crest Line */}
                    <path
                      d={`M0,${polarSeaWaterY} Q160,${polarSeaWaterY - polarWaveAmplitude * Math.sin(animTime * 0.003)} 320,${polarSeaWaterY + polarWaveAmplitude * Math.cos(animTime * 0.003)} T640,${polarSeaWaterY} L640,${polarSeaWaterY + 6} L0,${polarSeaWaterY + 6} Z`}
                      fill="#7dd3fc"
                      opacity="0.45"
                    />

                    {/* Wind-blown Wave Whitecaps & Ocean Spray (Driven by windSpeed) */}
                    {windSpeed >= 8 && (
                      <g stroke="#ffffff" strokeWidth={Math.min(2.8, 1 + windSpeed * 0.04)} opacity="0.85" strokeLinecap="round">
                        {Array.from({ length: polarWaveChopCount }).map((_, wIdx) => {
                          const wx = (wIdx * (600 / polarWaveChopCount) + animTime * 0.06 * (windSpeed * 0.25 + 1)) % 620 + 10;
                          const wy = polarSeaWaterY + 10 + (wIdx % 4) * 20;
                          return (
                            <path
                              key={wIdx}
                              d={`M${wx},${wy} Q${wx + 10},${wy - polarWaveAmplitude * 0.7} ${wx + 22},${wy + 1}`}
                              fill="none"
                            />
                          );
                        })}
                      </g>
                    )}

                    {/* Arctic Freezing Sea Smoke / Steam Fog (Dense when humidity >= 45%) */}
                    {polarFogOpacity > 0.05 && (
                      <rect
                        x="0"
                        y={polarSeaWaterY - 24}
                        width="640"
                        height="48"
                        fill="url(#seaSmokeGrad)"
                        opacity={polarFogOpacity}
                      />
                    )}
                  </g>

                  {/* =================================================================== */}
                  {/* TIER 3: PRIMARY GLACIAL ICE SHELF (Dynamic Melting & Tongue Retreat) */}
                  {/* =================================================================== */}
                  {/* Glacial tongue horizontal edge retracts as ice melts */}
                  <path
                    d={`M0,195 L${275 - Math.round(polarIceMeltFraction * 60)},195 L${295 - Math.round(polarIceMeltFraction * 70)},235 L${265 - Math.round(polarIceMeltFraction * 60)},${polarSeaWaterY + 15} L0,${polarSeaWaterY + 15} Z`}
                    fill="url(#iceShelfGrad)"
                    stroke="#7dd3fc"
                    strokeWidth="1.5"
                  />
                  {/* Ice Cliff Face Subsurface Drop */}
                  <path
                    d={`M0,235 L${295 - Math.round(polarIceMeltFraction * 70)},235 L${285 - Math.round(polarIceMeltFraction * 68)},${polarSeaWaterY + 15} L0,${polarSeaWaterY + 15} Z`}
                    fill="url(#iceCliffFaceGrad)"
                    opacity="0.85"
                  />

                  {/* Supraglacial Cerulean Meltwater Lakes (Forms & expands on glacier when T > 0°C) */}
                  {temperature > 0 && (
                    <g>
                      {/* Primary Melt Lake */}
                      <ellipse
                        cx="140"
                        cy="198"
                        rx={10 + polarIceMeltFraction * 28}
                        ry={3 + polarIceMeltFraction * 6}
                        fill="url(#meltLakeGrad)"
                        stroke="#00f0ff"
                        strokeWidth="1.2"
                      />
                      {/* Secondary Melt Puddle */}
                      <ellipse
                        cx="65"
                        cy="197"
                        rx={7 + polarIceMeltFraction * 16}
                        ry={2.5 + polarIceMeltFraction * 4}
                        fill="url(#meltLakeGrad)"
                        stroke="#00f0ff"
                        strokeWidth="1"
                      />
                    </g>
                  )}

                  {/* Rayleigh Light-Scattering Glacial Crevasses (Electric Blue Subsurface Glow) */}
                  <g stroke="url(#rayleighCrevasseGrad)" strokeWidth="3" fill="none" strokeLinecap="round">
                    <path d={`M35,200 L55,235 L45,${Math.min(275, polarSeaWaterY + 10)}`} />
                    <path d={`M110,198 L135,240 L125,${Math.min(278, polarSeaWaterY + 12)}`} />
                    <path d={`M195,202 L220,245 L205,${Math.min(275, polarSeaWaterY + 8)}`} />
                    {polarIceMeltFraction < 0.6 && (
                      <path d={`M${255 - Math.round(polarIceMeltFraction * 40)},205 L${272 - Math.round(polarIceMeltFraction * 45)},242 L${260 - Math.round(polarIceMeltFraction * 45)},${Math.min(270, polarSeaWaterY + 6)}`} />
                    )}
                  </g>
                  {/* Secondary Fracture Fissures */}
                  <g stroke="#00f0ff" strokeWidth="1.5" fill="none" opacity="0.85">
                    <path d="M55,235 L75,255" />
                    <path d="M135,240 L155,265" />
                    <path d="M220,245 L235,268" />
                  </g>

                  {/* Hanging Icicles along the Ice Cliff Lip */}
                  <g fill="#bae6fd" opacity="0.9">
                    {[20, 45, 80, 105, 140, 175, 210, 245].filter(ix => ix < (285 - polarIceMeltFraction * 65)).map((ix, idx) => (
                      <polygon
                        key={idx}
                        points={`${ix},235 ${ix + 4},235 ${ix + 2},${244 + (idx % 3) * 4}`}
                      />
                    ))}
                  </g>

                  {/* Supraglacial Meltwater Waterfall (Plunges into rising sea level when Temp > 0°C) */}
                  {temperature > 0 && (
                    <g>
                      {/* Supraglacial Melt Stream Ribbon on top of shelf */}
                      <path d="M140,198 Q180,215 205,235" fill="none" stroke="#00f0ff" strokeWidth="3" opacity="0.9" />
                      {/* Plunging Waterfall over cliff face directly into polarSeaWaterY */}
                      <rect x="203" y="235" width="6" height={Math.max(4, polarSeaWaterY - 235)} fill="#38bdf8" opacity="0.9" />
                      <line x1="206" y1="235" x2="206" y2={polarSeaWaterY} stroke="#ffffff" strokeWidth="2" strokeDasharray="4 2" />
                      {/* White Foam & Splash Mist at water surface */}
                      <ellipse cx="206" cy={polarSeaWaterY} rx="15" ry="4.5" fill="#ffffff" opacity="0.95" />
                      <ellipse cx="206" cy={polarSeaWaterY} rx="24" ry="7.5" fill="none" stroke="#bae6fd" strokeWidth="2" className="animate-ping" />
                    </g>
                  )}

                  {/* =================================================================== */}
                  {/* DYNAMIC ICEBERG CALVING ANIMATION (Triggered when Temp > 0°C)       */}
                  {/* Chunks break away from main shelf, plunge, splash, and drift out    */}
                  {/* =================================================================== */}
                  {isPolarCalving ? (
                    <g>
                      {/* PHASE 0: TENSILE CREVASSE FISSURE (Rifts open right before detachment) */}
                      {calvingProgress < 0.28 && (
                        <g>
                          {/* Widening glowing blue tension fracture at the cliff edge */}
                          <line
                            x1={shelfEdgeX - 6}
                            y1="195"
                            x2={shelfEdgeX - 4}
                            y2={polarSeaWaterY}
                            stroke="#00f0ff"
                            strokeWidth={Math.min(6, 1.5 + (calvingProgress / 0.28) * 4.5)}
                            opacity={0.9}
                          />
                          <line
                            x1={shelfEdgeX - 6}
                            y1="195"
                            x2={shelfEdgeX - 4}
                            y2={polarSeaWaterY}
                            stroke="#ffffff"
                            strokeWidth="1.2"
                          />
                          {/* Crumbling ice dust trickling down fissure */}
                          {Array.from({ length: 4 }).map((_, dIdx) => (
                            <circle
                              key={dIdx}
                              cx={shelfEdgeX - 5 + Math.sin(animTime * 0.01 + dIdx) * 2}
                              cy={200 + ((animTime * 0.08 + dIdx * 15) % Math.max(10, polarSeaWaterY - 200))}
                              r="1.2"
                              fill="#ffffff"
                              opacity="0.8"
                            />
                          ))}
                        </g>
                      )}

                      {/* PHASE 1: DETACHING & PLUNGING ICE CHUNKS (Breaking away from shelf) */}
                      {calvingProgress >= 0.20 && calvingProgress < 0.58 && (() => {
                        const fallProg = (calvingProgress - 0.20) / 0.38;
                        const easeFall = fallProg * fallProg; // Gravity acceleration
                        const chunkX = (shelfEdgeX - 4) + fallProg * 28;
                        const chunkY = 196 + easeFall * (polarSeaWaterY - 188);
                        const chunkRot = fallProg * 36;

                        // Secondary smaller serac fragment falling beside it
                        const chunk2X = shelfEdgeX + 8 + fallProg * 42;
                        const chunk2Y = 210 + Math.pow(fallProg, 1.7) * (polarSeaWaterY - 198);
                        const chunk2Rot = -fallProg * 58;

                        return (
                          <g>
                            {/* Primary Massive Tabular Ice Chunk Shearing Off */}
                            <g transform={`translate(${chunkX}, ${chunkY}) rotate(${chunkRot})`}>
                              {/* Crystalline Tabular Ice Block */}
                              <polygon points="0,0 36,-12 42,38 6,46" fill="#f8fafc" stroke="#38bdf8" strokeWidth="1.5" />
                              {/* Subsurface Electric Cyan Core */}
                              <polygon points="6,46 42,38 46,55 10,60" fill="#0284c7" opacity="0.85" />
                              <line x1="12" y1="4" x2="16" y2="42" stroke="#bae6fd" strokeWidth="1.2" />
                            </g>

                            {/* Secondary Jagged Serac Fragment Tumbling */}
                            <g transform={`translate(${chunk2X}, ${chunk2Y}) rotate(${chunk2Rot})`}>
                              <polygon points="0,0 18,-6 22,22 4,26" fill="#e0f2fe" stroke="#00f0ff" strokeWidth="1.2" />
                              <polygon points="4,26 22,22 25,32 7,35" fill="#0369a1" opacity="0.8" />
                            </g>

                            {/* Small Shards & Ice Splinters Showering Down */}
                            {[
                              { ox: 12, oy: -8, r: 2 },
                              { ox: 25, oy: 15, r: 2.5 },
                              { ox: -5, oy: 25, r: 1.8 },
                              { ox: 38, oy: 5, r: 2.2 },
                            ].map((shard, sIdx) => (
                              <circle
                                key={sIdx}
                                cx={chunkX + shard.ox + Math.sin(animTime * 0.02 + sIdx) * 4}
                                cy={chunkY + shard.oy + easeFall * 15}
                                r={shard.r}
                                fill="#ffffff"
                                stroke="#7dd3fc"
                                strokeWidth="0.8"
                                opacity="0.9"
                              />
                            ))}
                          </g>
                        );
                      })()}

                      {/* PHASE 2: EXPLOSIVE OCEAN IMPACT & WATER SPLASH GEYSERS */}
                      {calvingProgress >= 0.50 && calvingProgress < 0.78 && (() => {
                        const splashProg = (calvingProgress - 0.50) / 0.28;
                        const impactX = shelfEdgeX + 26;
                        const splashHeight = Math.sin(splashProg * Math.PI) * 44;
                        const splashWidth = 18 + splashProg * 38;
                        const fadeOpacity = Math.max(0, 1 - splashProg);

                        return (
                          <g opacity={fadeOpacity}>
                            {/* Towering Twin Water Plumes Erupting Skyward */}
                            <path
                              d={`M${impactX},${polarSeaWaterY} Q${impactX - splashWidth * 0.5},${polarSeaWaterY - splashHeight * 1.1} ${impactX - splashWidth},${polarSeaWaterY - splashHeight * 0.7} Q${impactX - splashWidth * 0.6},${polarSeaWaterY - splashHeight * 0.2} ${impactX - splashWidth * 0.3},${polarSeaWaterY} Z`}
                              fill="#e0f2fe"
                              stroke="#ffffff"
                              strokeWidth="1.5"
                            />
                            <path
                              d={`M${impactX},${polarSeaWaterY} Q${impactX + splashWidth * 0.5},${polarSeaWaterY - splashHeight * 1.2} ${impactX + splashWidth},${polarSeaWaterY - splashHeight * 0.75} Q${impactX + splashWidth * 0.6},${polarSeaWaterY - splashHeight * 0.2} ${impactX + splashWidth * 0.3},${polarSeaWaterY} Z`}
                              fill="#e0f2fe"
                              stroke="#ffffff"
                              strokeWidth="1.5"
                            />

                            {/* Concentric Impact Surge Wave Rings in Ocean */}
                            <ellipse
                              cx={impactX}
                              cy={polarSeaWaterY}
                              rx={18 + splashProg * 58}
                              ry={4.5 + splashProg * 14}
                              fill="none"
                              stroke="#ffffff"
                              strokeWidth={Math.max(1, 3.5 * (1 - splashProg))}
                            />
                            <ellipse
                              cx={impactX}
                              cy={polarSeaWaterY}
                              rx={10 + splashProg * 38}
                              ry={2.5 + splashProg * 9}
                              fill="none"
                              stroke="#38bdf8"
                              strokeWidth="2"
                            />

                            {/* Foaming White Splash Beads in Air */}
                            {[
                              { dx: -18, dy: -28, r: 3.5 },
                              { dx: -8, dy: -38, r: 3 },
                              { dx: 10, dy: -42, r: 3.5 },
                              { dx: 22, dy: -26, r: 3 },
                              { dx: 0, dy: -22, r: 4 },
                            ].map((drop, dIdx) => (
                              <circle
                                key={dIdx}
                                cx={impactX + drop.dx * (1 + splashProg * 0.5)}
                                cy={polarSeaWaterY + drop.dy * Math.sin(splashProg * Math.PI)}
                                r={drop.r * (1 - splashProg * 0.3)}
                                fill="#ffffff"
                                stroke="#7dd3fc"
                                strokeWidth="0.8"
                              />
                            ))}
                          </g>
                        );
                      })()}

                      {/* PHASE 3: BUOYANT BOBBING & DRIFTING CALVED ICEBERG */}
                      {calvingProgress >= 0.72 && (() => {
                        const driftProg = (calvingProgress - 0.72) / 0.28;
                        const bergX = shelfEdgeX + 28 + driftProg * 45;
                        const bobDamp = Math.sin(driftProg * Math.PI * 4) * (8 * (1 - driftProg));
                        const bergY = polarSeaWaterY - 14 + bobDamp;
                        const bergRot = 14 + Math.sin(driftProg * Math.PI * 3) * (6 * (1 - driftProg));

                        return (
                          <g transform={`translate(${bergX}, ${bergY}) rotate(${bergRot})`}>
                            {/* Freshly Calved Tabular Iceberg */}
                            <polygon points="0,0 44,-10 50,28 8,36" fill="#f8fafc" stroke="#38bdf8" strokeWidth="1.8" />
                            {/* Submerged Blue Base */}
                            <polygon points="8,36 50,28 54,48 12,52" fill="#0284c7" opacity="0.85" />
                            {/* Calving Cleavage Line */}
                            <line x1="20" y1="2" x2="24" y2="32" stroke="#bae6fd" strokeWidth="1.2" />
                            {/* Waterline Wake Foam */}
                            <ellipse cx="26" cy="30" rx="32" ry="5.5" fill="none" stroke="#ffffff" strokeWidth="1.5" opacity={0.8} />
                          </g>
                        );
                      })()}

                      {/* Drifting Older Calved Bergs in the Fjord (Visual evidence of ongoing melting) */}
                      <g transform={`translate(${shelfEdgeX + 95 + Math.sin(animTime * 0.001) * 6}, ${polarSeaWaterY - 8 + Math.cos(animTime * 0.002) * 2}) rotate(8)`}>
                        <polygon points="0,0 35,-8 40,22 6,28" fill="#f1f5f9" stroke="#7dd3fc" strokeWidth="1.4" />
                        <polygon points="6,28 40,22 43,36 9,40" fill="#0284c7" opacity="0.75" />
                        <ellipse cx="20" cy="24" rx="26" ry="5" fill="none" stroke="#bae6fd" strokeWidth="1" opacity={0.6} />
                      </g>
                    </g>
                  ) : (
                    /* INTACT SOLID GLACIAL SHELF (Sub-Zero Freeze Equilibrium - Zero Calving) */
                    <g>
                      {/* Intact Grounded Tabular Iceberg locked in shorefast ice */}
                      <g>
                        <polygon points="315,245 375,195 425,245 405,275 330,270" fill="#f8fafc" stroke="#93c5fd" strokeWidth="1.8" />
                        <polygon points="330,270 405,275 395,285 340,282" fill="#0284c7" opacity="0.8" />
                        <line x1="375" y1="195" x2="370" y2="272" stroke="#bae6fd" strokeWidth="1.5" />
                      </g>
                    </g>
                  )}

                  {/* Floating Sea Ice Pack Floes (Dynamically Shrinking with Temperature) */}
                  <g>
                    {/* Floe 1 (Main resting floe for Harp Seals) */}
                    <ellipse
                      cx="465"
                      cy="305"
                      rx={Math.max(22, Math.round(68 * (1 - polarIceMeltFraction * 0.6)))}
                      ry={Math.max(7, Math.round(18 * (1 - polarIceMeltFraction * 0.6)))}
                      fill="#f8fafc"
                      stroke="#7dd3fc"
                      strokeWidth="1.8"
                    />
                    <ellipse
                      cx="465"
                      cy="307"
                      rx={Math.max(20, Math.round(65 * (1 - polarIceMeltFraction * 0.6)))}
                      ry={Math.max(6, Math.round(15 * (1 - polarIceMeltFraction * 0.6)))}
                      fill="#e0f2fe"
                      opacity="0.65"
                    />
                    {/* Melt Puddle on Floe 1 when T > 0°C */}
                    {temperature > 0 && (
                      <ellipse
                        cx="475"
                        cy="305"
                        rx={Math.max(4, 18 * polarIceMeltFraction)}
                        ry={Math.max(1.5, 5 * polarIceMeltFraction)}
                        fill="#38bdf8"
                        opacity="0.75"
                      />
                    )}

                    {/* Floe 2 (Drifting sea ice floe) */}
                    <ellipse
                      cx="365"
                      cy="345"
                      rx={Math.max(14, Math.round(58 * (1 - polarIceMeltFraction * 0.7)))}
                      ry={Math.max(4.5, Math.round(15 * (1 - polarIceMeltFraction * 0.7)))}
                      fill="#f8fafc"
                      stroke="#7dd3fc"
                      strokeWidth="1.8"
                    />

                    {/* Floe 3 */}
                    <ellipse
                      cx="565"
                      cy="340"
                      rx={Math.max(12, Math.round(52 * (1 - polarIceMeltFraction * 0.75)))}
                      ry={Math.max(4, Math.round(14 * (1 - polarIceMeltFraction * 0.75)))}
                      fill="#f8fafc"
                      stroke="#7dd3fc"
                      strokeWidth="1.8"
                    />

                    {/* Drifting Melting Brash Ice Bits */}
                    <polygon points="275,325 285,322 288,328 278,330" fill="#f8fafc" stroke="#38bdf8" strokeWidth="1" />
                    <polygon points="420,365 432,362 435,368 422,370" fill="#f8fafc" stroke="#38bdf8" strokeWidth="1" />
                    {temperature > 4 && (
                      <g fill="#bae6fd" stroke="#38bdf8" strokeWidth="0.8" opacity="0.8">
                        <polygon points="340,310 348,308 349,313 342,314" />
                        <polygon points="505,348 514,346 515,351 507,352" />
                      </g>
                    )}
                  </g>

                  {/* =================================================================== */}
                  {/* RIGHT COASTLINE: PRISTINE ARCTIC FAST-ICE PLATFORM (ZERO BROWN LAND)*/}
                  {/* Dynamic ice foot retreats and submerges under rising polar sea level */}
                  {/* =================================================================== */}
                  <g>
                    {/* Pristine Multi-Year Fast-Ice Crystalline Platform */}
                    <path
                      d={`M${485 + Math.round(polarIceMeltFraction * 45)},${Math.max(248, polarSeaWaterY + 4)} Q560,${236 + Math.round(polarIceMeltFraction * 20)} 640,${244 + Math.round(polarIceMeltFraction * 18)} L640,400 L${475 + Math.round(polarIceMeltFraction * 40)},400 Z`}
                      fill="url(#polarFastIceGrad)"
                      stroke="#7dd3fc"
                      strokeWidth="1.5"
                    />

                    {/* Glacial Pressure Ridges & Crystalline Ice Crevasses (Electric Blue) */}
                    <g stroke="#00f0ff" strokeWidth="1.8" fill="none" opacity="0.85" strokeLinecap="round">
                      <path d="M525,270 L555,282 L595,276 L630,288" />
                      <path d="M555,282 L568,318" />
                      <path d="M595,276 L608,308" />
                      <path d="M512,300 L542,314 L580,306" />
                    </g>
                    <g stroke="#38bdf8" strokeWidth="1.2" fill="none" opacity="0.7">
                      <path d="M535,288 L552,298" />
                      <path d="M575,290 L590,302" />
                      <path d="M605,315 L625,325" />
                    </g>

                    {/* Supraglacial Cerulean Meltwater Lakes on Right Fast-Ice (Expanding with Temp) */}
                    {temperature > 0 && (
                      <g>
                        <ellipse
                          cx="570"
                          cy="268"
                          rx={8 + polarIceMeltFraction * 18}
                          ry={2.5 + polarIceMeltFraction * 5}
                          fill="url(#meltLakeGrad)"
                          stroke="#00f0ff"
                          strokeWidth="1"
                        />
                        <ellipse
                          cx="618"
                          cy="282"
                          rx={5 + polarIceMeltFraction * 12}
                          ry={1.8 + polarIceMeltFraction * 3.5}
                          fill="url(#meltLakeGrad)"
                          stroke="#00f0ff"
                          strokeWidth="0.8"
                        />
                      </g>
                    )}

                    {/* Crystalline Subsurface Rim along Waterline */}
                    <line
                      x1={480 + Math.round(polarIceMeltFraction * 45)}
                      y1={polarSeaWaterY}
                      x2={640}
                      y2={polarSeaWaterY}
                      stroke="#bae6fd"
                      strokeWidth="2"
                      opacity="0.85"
                    />
                  </g>

                  {/* =================================================================== */}
                  {/* ARCTIC WILDLIFE: DYNAMIC POLAR BEARS, HARP SEALS & SWIMMING SEALS   */}
                  {/* =================================================================== */}
                  {/* Soaring Arctic Snow Petrels (Banking & Flapping in the Wind) */}
                  <g opacity={localPolarTelemetry.condition === 'blizzard_storm' ? 0.35 : 0.85}>
                    {[
                      { bx: 170, by: 72, speed: 0.014, s: 0.75, flapSpeed: 0.013 },
                      { bx: 260, by: 58, speed: 0.017, s: 0.9, flapSpeed: 0.015 },
                      { bx: 340, by: 82, speed: 0.012, s: 0.65, flapSpeed: 0.011 },
                    ].map((bird, bIdx) => {
                      const bx = (bird.bx + animTime * bird.speed * (windSpeed * 0.08 + 1)) % 700 - 40;
                      const by = bird.by + Math.sin(animTime * 0.003 + bIdx * 2) * 8;
                      const wingWing = Math.sin(animTime * bird.flapSpeed + bIdx) * 5.5;
                      return (
                        <g key={bIdx} transform={`translate(${bx}, ${by}) scale(${bird.s})`}>
                          <path
                            d={`M0,0 Q7,${-5 + wingWing} 15,${-1 + wingWing} Q8,2 0,0 Q-7,${-5 + wingWing} -15,${-1 + wingWing} Q-8,2 0,0`}
                            fill="#f8fafc"
                            stroke="#bae6fd"
                            strokeWidth="0.8"
                          />
                          <ellipse cx="0" cy="1" rx="2.5" ry="1.2" fill="#cbd5e1" />
                        </g>
                      );
                    })}
                  </g>

                  {/* Distant Bowhead Whale / Beluga Surfacing with Blowhole Water Spout */}
                  {polarSeaWaterY <= 248 && (
                    <g transform={`translate(285, ${polarSeaWaterY - 14})`}>
                      {/* Whale Sleek Dark Back Surfacing */}
                      <ellipse cx="0" cy="14" rx="28" ry="6" fill="#0f172a" opacity="0.8" />
                      {/* Periodic Blowhole Geyser / Steam Spout */}
                      {((animTime * 0.0008) % 4) < 1.3 && (
                        <g opacity={1 - (((animTime * 0.0008) % 4) / 1.3)}>
                          <path
                            d="M0,14 C-4,5 -7,-7 -10,-15 C-5,-10 0,0 0,14 C0,0 5,-10 10,-15 C7,-7 4,5 0,14"
                            fill="#e0f2fe"
                            stroke="#ffffff"
                            strokeWidth="0.9"
                          />
                          <circle cx="-10" cy="-15" r="3" fill="#ffffff" opacity="0.95" />
                          <circle cx="10" cy="-15" r="3" fill="#ffffff" opacity="0.95" />
                          <ellipse cx="0" cy="14" rx="16" ry="3.5" fill="none" stroke="#bae6fd" strokeWidth="1.2" className="animate-ping" />
                        </g>
                      )}
                    </g>
                  )}

                  {/* Polar Bear Family (Mother + Cub with Dynamic Walk Cycle & Warm Breath Puffs) */}
                  {temperature <= 2 && (
                    <g>
                      {/* Fresh Paw Prints in the Glacial Snow */}
                      <g fill="#94a3b8" opacity="0.5">
                        <ellipse cx="115" cy="202" rx="2" ry="1.2" />
                        <ellipse cx="128" cy="204" rx="2" ry="1.2" />
                        <ellipse cx="140" cy="202" rx="2" ry="1.2" />
                        <ellipse cx="155" cy="203" rx="2.5" ry="1.5" />
                        <ellipse cx="170" cy="202" rx="2.5" ry="1.5" />
                      </g>

                      {/* Mother Polar Bear (Dynamic Walking Gait & Breath Cloud) */}
                      <g transform={`translate(${185 + Math.sin(animTime * 0.002) * 2.5}, ${192 + Math.abs(Math.sin(animTime * 0.004)) * 1.5})`}>
                        {/* Body Torso */}
                        <ellipse cx="0" cy="0" rx="18" ry="10" fill="#f8fafc" stroke="#e2e8f0" strokeWidth="1.2" />
                        {/* Muscular Shoulders & Neck */}
                        <ellipse cx="12" cy="-3" rx="10" ry="7" fill="#f8fafc" />
                        {/* Head & Snout with Subtle Tilt */}
                        <g transform={`rotate(${Math.sin(animTime * 0.002) * 3}, 21, -4)`}>
                          <circle cx="21" cy="-4" r="5" fill="#f8fafc" />
                          <path d="M21,-6 L27,-3 L21,0 Z" fill="#f8fafc" />
                          {/* Black Nose & Eye */}
                          <circle cx="27" cy="-3" r="1.3" fill="#0f172a" />
                          <circle cx="21" cy="-5" r="1" fill="#0f172a" />
                          {/* Small Rounded Furry Ear */}
                          <circle cx="18" cy="-8" r="1.5" fill="#e2e8f0" />

                          {/* Exhaled Condensation Breath Puff (Sub-zero Arctic Phenomenon) */}
                          <g opacity={Math.max(0.3, 0.85 - (temperature + 20) * 0.02)}>
                            <ellipse
                              cx={29 + ((animTime * 0.003) % 1) * 7}
                              cy={-4 - ((animTime * 0.003) % 1) * 5}
                              rx={1.5 + ((animTime * 0.003) % 1) * 3.5}
                              ry={1.2 + ((animTime * 0.003) % 1) * 2.2}
                              fill="#ffffff"
                              opacity={0.75 * (1 - ((animTime * 0.003) % 1))}
                            />
                          </g>
                        </g>

                        {/* 4 Heavy Polar Paws (Animated Walking Strides) */}
                        <rect
                          x="-14"
                          y="6"
                          width="4.5"
                          height="9"
                          fill="#f8fafc"
                          rx="1"
                          transform={`rotate(${Math.sin(animTime * 0.005) * 8}, -12, 6)`}
                        />
                        <rect
                          x="-6"
                          y="5"
                          width="4.5"
                          height="9"
                          fill="#e2e8f0"
                          rx="1"
                          transform={`rotate(${-Math.sin(animTime * 0.005) * 8}, -4, 5)`}
                        />
                        <rect
                          x="6"
                          y="5"
                          width="4.5"
                          height="9"
                          fill="#f8fafc"
                          rx="1"
                          transform={`rotate(${Math.sin(animTime * 0.005) * 8}, 8, 5)`}
                        />
                        <rect
                          x="13"
                          y="6"
                          width="4.5"
                          height="9"
                          fill="#e2e8f0"
                          rx="1"
                          transform={`rotate(${-Math.sin(animTime * 0.005) * 8}, 15, 6)`}
                        />
                        {/* Little Tail with Gentle Wag */}
                        <circle
                          cx="-18"
                          cy="-2"
                          r="2"
                          fill="#f8fafc"
                          transform={`rotate(${Math.sin(animTime * 0.008) * 10}, -18, -2)`}
                        />
                      </g>

                      {/* Playful Polar Bear Cub (Bouncing Behind Mother & Wagging Tail) */}
                      <g transform={`translate(${152 + Math.sin(animTime * 0.002) * 2.5}, ${196 + Math.abs(Math.sin(animTime * 0.006)) * 2}) scale(0.6)`}>
                        <ellipse cx="0" cy="0" rx="14" ry="8" fill="#f8fafc" stroke="#e2e8f0" strokeWidth="1" />
                        <circle cx="14" cy="-3" r="4.5" fill="#f8fafc" />
                        <circle cx="18" cy="-3" r="1.1" fill="#0f172a" />
                        <circle cx="13" cy="-4.5" r="0.9" fill="#0f172a" />
                        <circle cx="11" cy="-6" r="1.2" fill="#e2e8f0" />
                        {/* Cub Snout Breath Cloud */}
                        <circle
                          cx={20 + ((animTime * 0.004) % 1) * 6}
                          cy={-3 - ((animTime * 0.004) % 1) * 4}
                          r={1.2 + ((animTime * 0.004) % 1) * 2.2}
                          fill="#ffffff"
                          opacity={0.7 * (1 - ((animTime * 0.004) % 1))}
                        />
                        {/* Cub Stepping Paws */}
                        <rect x="-10" y="4" width="3.5" height="7" fill="#f8fafc" rx="1" transform={`rotate(${Math.sin(animTime * 0.007) * 9}, -8, 4)`} />
                        <rect x="6" y="4" width="3.5" height="7" fill="#f8fafc" rx="1" transform={`rotate(${-Math.sin(animTime * 0.007) * 9}, 8, 4)`} />
                        {/* Cub Playful Tail Wag */}
                        <circle cx="-14" cy="-1" r="1.6" fill="#f8fafc" transform={`rotate(${Math.sin(animTime * 0.012) * 15}, -14, -1)`} />
                      </g>
                    </g>
                  )}

                  {/* Harp Seal & Fluffy Whitecoat Pup on Ice Floe (With Head Turns & Tail Wiggles) */}
                  <g transform="translate(460, 298)">
                    {/* Mother Harp Seal */}
                    <ellipse cx="0" cy="0" rx="15" ry="7" fill="#475569" stroke="#334155" strokeWidth="1" />
                    {/* Head with Alert Head Tilts */}
                    <g transform={`rotate(${Math.sin(animTime * 0.002) * 4}, -13, -4)`}>
                      <circle cx="-13" cy="-4" r="5" fill="#334155" />
                      <circle cx="-14" cy="-5" r="1" fill="#f8fafc" />
                      {/* Mother Seal Breath Vapor Puff */}
                      <circle
                        cx={-17 - ((animTime * 0.0025) % 1) * 5}
                        cy={-4 - ((animTime * 0.0025) % 1) * 4}
                        r={1 + ((animTime * 0.0025) % 1) * 2.5}
                        fill="#ffffff"
                        opacity={0.65 * (1 - ((animTime * 0.0025) % 1))}
                      />
                    </g>
                    {/* Rear Flipper gently flapping */}
                    <g transform={`rotate(${Math.sin(animTime * 0.004) * 8}, 14, 2)`}>
                      <ellipse cx="14" cy="2" rx="6" ry="2.5" fill="#334155" />
                    </g>

                    {/* Cute Fluffy Whitecoat Pup (Blinks & Wiggles Flippers) */}
                    <g transform="translate(9, -4)">
                      <ellipse cx="0" cy="0" rx="8" ry="4.5" fill="#ffffff" stroke="#e2e8f0" strokeWidth="0.8" />
                      {/* Pup Head with Cute Shiny Dark Eyes */}
                      <circle cx="-6" cy="-1" r="3" fill="#ffffff" />
                      <circle cx="-7" cy="-1.5" r={0.9 + Math.sin(animTime * 0.004) * 0.15} fill="#0f172a" />
                      <circle cx="-7.3" cy="-1.8" r="0.3" fill="#ffffff" />
                      {/* Little Black Snout & Whiskers */}
                      <circle cx="-8.8" cy="-0.6" r="0.6" fill="#0f172a" />
                      <line x1="-9" y1="-0.6" x2="-11" y2="-1" stroke="#cbd5e1" strokeWidth="0.5" />
                      <line x1="-9" y1="-0.6" x2="-11" y2="0" stroke="#cbd5e1" strokeWidth="0.5" />
                      {/* Little Side Flipper Wiggling */}
                      <ellipse
                        cx="0"
                        cy="3"
                        rx="3"
                        ry="1.4"
                        fill="#f1f5f9"
                        stroke="#cbd5e1"
                        strokeWidth="0.5"
                        transform={`rotate(${Math.sin(animTime * 0.006) * 12}, 0, 3)`}
                      />
                    </g>
                  </g>

                  {/* Swimming Seal Surfacing & Diving in Open Water Lead */}
                  {(() => {
                    const divePhase = Math.sin(animTime * 0.0018);
                    const swimX = 335 + Math.sin(animTime * 0.001) * 25;
                    const swimY = 332 + divePhase * 5;
                    const isSurfaced = divePhase < 0.4;

                    return (
                      <g transform={`translate(${swimX}, ${swimY})`}>
                        {/* Subsurface Body Silhouette */}
                        <ellipse cx="0" cy="2" rx="7" ry="3.5" fill="#1e293b" opacity="0.65" />
                        {/* Surfaced Seal Head & Whiskers */}
                        {isSurfaced && (
                          <g>
                            <circle cx="0" cy="-2" r="5.5" fill="#334155" />
                            <circle cx="-1.5" cy="-3.5" r="1.2" fill="#ffffff" />
                            <circle cx="-1.5" cy="-3.5" r="0.7" fill="#0f172a" />
                            <ellipse cx="0" cy="0" rx="3" ry="1.5" fill="#1e293b" />
                            {/* Whiskers */}
                            <line x1="2" y1="-0.5" x2="6" y2="-1" stroke="#94a3b8" strokeWidth="0.6" />
                            <line x1="2" y1="0.5" x2="6" y2="1.5" stroke="#94a3b8" strokeWidth="0.6" />
                            {/* Exhaled Breathing Steam Puff */}
                            <circle cx="2" cy="-6" r="2.5" fill="#ffffff" opacity="0.65" className="animate-pulse" />
                            {/* Surface Droplet Splashes */}
                            <circle cx="-4" cy="-1" r="1.2" fill="#7dd3fc" opacity="0.9" />
                            <circle cx="4" cy="-1" r="1.2" fill="#7dd3fc" opacity="0.9" />
                          </g>
                        )}
                        {/* Expanding Concentric Water Ripple Rings */}
                        <ellipse cx="0" cy="4" rx="16" ry="4.5" fill="none" stroke="#7dd3fc" strokeWidth="1.5" className="animate-ping" />
                        <ellipse cx="0" cy="4" rx="9" ry="2.5" fill="none" stroke="#bae6fd" strokeWidth="1" />
                      </g>
                    );
                  })()}

                  {/* =================================================================== */}
                  {/* AUTHENTIC ARCTIC SNOW IGLOO (Traditional Dome, Firelight & Chimney) */}
                  {/* Erased weird machines and replaced with beautiful traditional igloo */}
                  {/* =================================================================== */}
                  <g transform="translate(54, 150)">
                    {/* Natural Surrounding Snow Mound Foundation */}
                    <ellipse cx="46" cy="46" rx="48" ry="12" fill="#f8fafc" stroke="#bae6fd" strokeWidth="1.2" />

                    {/* Main Igloo Hemispherical Snow-Block Dome */}
                    <path
                      d="M10,46 C10,18 26,4 46,4 C66,4 82,18 82,46 Z"
                      fill="url(#iglooSnowGrad)"
                      stroke="#93c5fd"
                      strokeWidth="1.5"
                    />

                    {/* Carved Snow-Block Seam Lines (Traditional Spiraling Architecture) */}
                    <g stroke="#93c5fd" strokeWidth="1.1" fill="none" opacity="0.75">
                      {/* Horizontal Brick Tiers */}
                      <path d="M14,36 Q46,41 78,36" />
                      <path d="M20,25 Q46,29 72,25" />
                      <path d="M28,15 Q46,18 64,15" />
                      {/* Vertical Block Interlocking Joints */}
                      <line x1="30" y1="36" x2="28" y2="46" />
                      <line x1="48" y1="36" x2="48" y2="46" />
                      <line x1="66" y1="36" x2="68" y2="46" />
                      <line x1="24" y1="25" x2="22" y2="36" />
                      <line x1="40" y1="26" x2="38" y2="36" />
                      <line x1="58" y1="26" x2="60" y2="36" />
                      <line x1="36" y1="15" x2="34" y2="25" />
                      <line x1="54" y1="15" x2="56" y2="25" />
                    </g>

                    {/* Translucent Freshwater Ice Window Pane */}
                    <ellipse cx="46" cy="22" rx="7.5" ry="5.5" fill="#fef08a" stroke="#38bdf8" strokeWidth="1" opacity="0.9" />
                    {/* Cozy Amber Warmth Glow through the window */}
                    <ellipse cx="46" cy="22" rx="10" ry="7.5" fill="#f59e0b" opacity={0.35 + Math.sin(animTime * 0.003) * 0.15} />

                    {/* Low Wind-Deflecting Entrance Tunnel (Vestibule) */}
                    <path
                      d="M-2,46 C-2,34 8,33 18,34 L18,46 Z"
                      fill="#f1f5f9"
                      stroke="#93c5fd"
                      strokeWidth="1.3"
                    />
                    <path d="M2,40 Q10,42 18,40" stroke="#93c5fd" strokeWidth="1" fill="none" opacity="0.6" />
                    {/* Arched Crawlway Tunnel Entrance */}
                    <ellipse cx="5" cy="42" rx="4.5" ry="5.5" fill="#0f172a" />
                    {/* Warm Firelight Spill from inside the tunnel onto the blue snow */}
                    <ellipse cx="5" cy="44" rx="9" ry="3.5" fill="#fbbf24" opacity={0.45 + Math.sin(animTime * 0.003) * 0.12} />

                    {/* Top Ventilation Smoke Hole with Gentle Curling Smoke */}
                    <ellipse cx="46" cy="4" rx="3.5" ry="1.5" fill="#1e293b" />
                    <g opacity="0.75">
                      {[0, 1, 2].map((sIdx) => {
                        const smokeCycle = (animTime * 0.0018 + sIdx * 0.33) % 1;
                        const smokeY = 2 - smokeCycle * 26;
                        const smokeX = 46 + Math.sin(animTime * 0.004 + sIdx) * 4 + (windSpeed * smokeCycle * 1.8);
                        return (
                          <circle
                            key={sIdx}
                            cx={smokeX}
                            cy={smokeY}
                            r={2 + smokeCycle * 4}
                            fill="#f8fafc"
                            opacity={0.65 * (1 - smokeCycle)}
                          />
                        );
                      })}
                    </g>

                    {/* Traditional Arctic Wooden Sled (Qamutik) leaning against snow */}
                    <g transform="translate(86, 34) rotate(-16)">
                      <line x1="0" y1="0" x2="0" y2="18" stroke="#78350f" strokeWidth="2.5" strokeLinecap="round" />
                      <line x1="7" y1="0" x2="7" y2="18" stroke="#78350f" strokeWidth="2.5" strokeLinecap="round" />
                      <line x1="-1" y1="4" x2="8" y2="4" stroke="#b45309" strokeWidth="1.5" />
                      <line x1="-1" y1="9" x2="8" y2="9" stroke="#b45309" strokeWidth="1.5" />
                      <line x1="-1" y1="14" x2="8" y2="14" stroke="#b45309" strokeWidth="1.5" />
                    </g>

                    {/* Traditional Wooden Snowshoes planted in snow */}
                    <g transform="translate(74, 36)">
                      <ellipse cx="0" cy="0" rx="3" ry="8" fill="none" stroke="#92400e" strokeWidth="1.2" transform="rotate(7)" />
                      <line x1="-2" y1="-4" x2="2" y2="4" stroke="#d97706" strokeWidth="0.8" />
                      <line x1="2" y1="-4" x2="-2" y2="4" stroke="#d97706" strokeWidth="0.8" />
                    </g>
                  </g>

                  {/* =================================================================== */}
                  {/* DYNAMIC KATABATIC BLIZZARD STREAMERS (Reactive to Wind Speed)       */}
                  {/* =================================================================== */}
                  {windSpeed >= 6 && (
                    <g stroke="#ffffff" opacity={Math.min(0.95, 0.35 + (windSpeed / 50) * 0.6)} strokeLinecap="round">
                      {[
                        { x: 20, y: 80, l: 35 + windSpeed * 1.5, w: 1.2 },
                        { x: 120, y: 150, l: 50 + windSpeed * 1.8, w: 1.6 },
                        { x: 240, y: 95, l: 45 + windSpeed * 1.6, w: 1.4 },
                        { x: 340, y: 175, l: 60 + windSpeed * 2.0, w: 2.0 },
                        { x: 440, y: 120, l: 40 + windSpeed * 1.5, w: 1.5 },
                        { x: 530, y: 200, l: 55 + windSpeed * 1.8, w: 1.8 },
                        { x: 80, y: 260, l: 40 + windSpeed * 1.4, w: 1.2 },
                        { x: 280, y: 310, l: 65 + windSpeed * 2.2, w: 2.2 },
                        { x: 480, y: 350, l: 50 + windSpeed * 1.7, w: 1.6 },
                        { x: 580, y: 270, l: 45 + windSpeed * 1.5, w: 1.4 },
                      ].map((stream, idx) => {
                        const shiftX = (stream.x + animTime * (0.05 * (windSpeed * 0.4 + 1)) + idx * 40) % 700 - 60;
                        const angleDrop = 4 + (windSpeed > 25 ? 2 : 6);
                        return (
                          <line
                            key={idx}
                            x1={shiftX}
                            y1={stream.y}
                            x2={shiftX + stream.l}
                            y2={stream.y + angleDrop}
                            strokeWidth={stream.w}
                            className="animate-pulse"
                          />
                        );
                      })}
                    </g>
                  )}
                </svg>
              )}

              {/* Bottom Quick Metric Pills on Canvas */}
              <div className="absolute bottom-2 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] font-mono px-3 py-1.5 rounded-xl bg-slate-950/85 backdrop-blur-md border border-slate-800 text-slate-300">
                <div className="flex items-center gap-1.5">
                  <Thermometer className="w-3.5 h-3.5 text-amber-400" />
                  <span>
                    Temp: <strong className="text-white">{temperature}°C</strong>
                    {environment === 'polar' && <span className="text-sky-300 ml-1">(Chill: {currentWindChill}°C)</span>}
                  </span>
                </div>
                {environment === 'farm' && (
                  <>
                    <div className="flex items-center gap-1.5">
                      <Sprout className="w-3.5 h-3.5 text-emerald-400" />
                      <span>
                        Soil: <strong className={localFarmTelemetry.soilMoisturePct <= 24 ? 'text-amber-300' : localFarmTelemetry.soilMoisturePct >= 82 ? 'text-cyan-300' : 'text-emerald-300'}>{localFarmTelemetry.soilMoisturePct}%</strong>
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Droplets className="w-3.5 h-3.5 text-cyan-300" />
                      <span>
                        Evap: <strong className={localFarmTelemetry.evapRateMmDay >= 4.2 ? 'text-amber-300' : 'text-cyan-200'}>{localFarmTelemetry.evapRateMmDay} mm/d</strong>
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Snowflake className="w-3.5 h-3.5 text-sky-300" />
                      <span>
                        Frost: <strong className={localFarmTelemetry.frostStressPct >= 35 ? 'text-sky-300' : 'text-slate-400'}>{localFarmTelemetry.frostStressPct}%</strong>
                      </span>
                    </div>
                  </>
                )}
                {environment === 'polar' && (
                  <div className="flex items-center gap-1.5">
                    <Waves className="w-3.5 h-3.5 text-cyan-400" />
                    <span>
                      Sea Level: <strong className={polarWaterLevelRiseCm > 0 ? "text-amber-300" : "text-emerald-300"}>{polarWaterLevelRiseCm > 0 ? `+${polarWaterLevelRiseCm}cm` : 'Baseline'}</strong>
                      {polarIceMeltPct > 0 ? (
                        <span className="text-rose-300 ml-1">
                          (-{polarIceMeltPct}% Ice · <span className="text-amber-300 font-bold animate-pulse">⚡ Active Calving</span>)
                        </span>
                      ) : (
                        <span className="text-sky-300 ml-1">(Solid Ice Shelf)</span>
                      )}
                    </span>
                  </div>
                )}
                <div className="flex items-center gap-1.5">
                  <Cloud className="w-3.5 h-3.5 text-sky-300" />
                  <span>
                    Clouds: <strong className="text-white">{environment === 'farm' ? localFarmTelemetry.cloudCoverPct : localPolarTelemetry.cloudCoverPct}%</strong>
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Wind className="w-3.5 h-3.5 text-teal-400" />
                  <span>
                    Wind: <strong className="text-white">{windSpeed} m/s</strong>
                  </span>
                </div>
              </div>
            </div>

            {/* Dedicated Interactive Interventions Toolbar */}
            <div className="p-2.5 sm:p-3 rounded-2xl bg-slate-900/90 border border-slate-800 flex flex-wrap items-center justify-between gap-2 shadow-lg">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                  {environment === 'farm' ? (
                    <Sprout className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <Mountain className="w-4 h-4 text-sky-400" />
                  )}
                  <span>
                    {environment === 'farm'
                      ? 'Agronomic Interventions:'
                      : 'Cryospheric Interventions:'}
                  </span>
                </span>
                <span className="text-[10px] text-slate-400 hidden sm:inline">
                  {environment === 'farm'
                    ? 'Active crop defenses & growth acceleration'
                    : 'Snowpack albedo & traditional igloo insulation'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {environment === 'farm' ? (
                  <>
                    {/* Accelerate Growth Button */}
                    <button
                      onClick={handleAccelerateGrowth}
                      className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 border transition-all cursor-pointer shadow-md ${
                        growthBoosterActive
                          ? 'bg-emerald-500 text-slate-950 border-emerald-300 scale-95 shadow-[0_0_15px_rgba(16,185,129,0.5)]'
                          : 'bg-emerald-950/80 hover:bg-emerald-900/90 border-emerald-500/50 text-emerald-200 hover:border-emerald-400'
                      }`}
                      title="Feed sun & nutrients to visually accelerate plant growth stages"
                    >
                      <Sparkles className={`w-3.5 h-3.5 ${growthBoosterActive ? 'animate-spin text-slate-950' : 'text-emerald-400'}`} />
                      <span>{growthBoosterActive ? 'Accelerating Growth...' : '🌿 Feed & Grow Plants'}</span>
                      <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-900/70 text-emerald-300 hidden md:inline border border-emerald-700/50">
                        Stage {manualGrowthStage}/4
                      </span>
                    </button>

                    {/* Irrigation Booster */}
                    <button
                      onClick={handleIrrigate}
                      disabled={irrigationActive}
                      className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 border transition-all cursor-pointer shadow-md ${
                        irrigationActive
                          ? 'bg-cyan-500 text-slate-950 border-cyan-300 scale-95 shadow-[0_0_15px_rgba(6,182,212,0.5)]'
                          : 'bg-cyan-950/80 hover:bg-cyan-900/90 border-cyan-500/50 text-cyan-200 hover:border-cyan-400'
                      }`}
                      title="Spray irrigation mist: Cools crop canopy by -2°C and adds +14% humidity"
                    >
                      <CloudRain className={`w-3.5 h-3.5 ${irrigationActive ? 'animate-bounce text-slate-950' : 'text-cyan-400'}`} />
                      <span>{irrigationActive ? 'Spraying Mist...' : '💦 Irrigate Field'}</span>
                    </button>

                    {/* Shelterbelt Toggle */}
                    <button
                      onClick={() => setShelterbeltActive((prev) => !prev)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 border transition-all cursor-pointer shadow-md ${
                        shelterbeltActive
                          ? 'bg-emerald-500 text-slate-950 border-emerald-300 shadow-[0_0_15px_rgba(16,185,129,0.5)]'
                          : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-300'
                      }`}
                      title="Toggle windbreak tree line: cuts wind velocity hitting crops by 50%"
                    >
                      <Trees className={`w-3.5 h-3.5 ${shelterbeltActive ? 'text-slate-950' : 'text-emerald-400'}`} />
                      <span>{shelterbeltActive ? '🌲 Windbreak: ON' : '🌲 Plant Windbreak'}</span>
                    </button>
                  </>
                ) : (
                  <>
                    {/* Albedo Cloud Seeding */}
                    <button
                      onClick={handleAlbedoSpray}
                      disabled={albedoBoosterActive}
                      className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 border transition-all cursor-pointer shadow-md ${
                        albedoBoosterActive
                          ? 'bg-cyan-400 text-slate-950 border-cyan-200 scale-95 shadow-[0_0_15px_rgba(56,189,248,0.5)]'
                          : 'bg-sky-950/80 hover:bg-sky-900/90 border-sky-500/50 text-sky-200 hover:border-sky-400'
                      }`}
                      title="Deploy marine cloud brightening to boost snow surface albedo by +0.08 and cool by -1.5°C"
                    >
                      <Sun className="w-3.5 h-3.5 text-sky-300" />
                      <span>{albedoBoosterActive ? 'Boosting Albedo...' : '❄️ Boost Albedo'}</span>
                      <span className="text-[9px] px-1.5 py-0.2 rounded bg-sky-900/70 text-sky-200 hidden md:inline border border-sky-700/50">
                        +0.08 Refl
                      </span>
                    </button>

                    {/* Pack Snowpack & Igloo Insulation Toggle */}
                    <button
                      onClick={handleToggleThermosyphon}
                      className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 border transition-all cursor-pointer shadow-md ${
                        thermosyphonActive
                          ? 'bg-sky-400 text-slate-950 border-sky-200 shadow-[0_0_15px_rgba(56,189,248,0.5)]'
                          : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-300'
                      }`}
                      title="Pack fresh snowpack to insulate the igloo and preserve multi-year fast-ice"
                    >
                      <Snowflake className={`w-3.5 h-3.5 ${thermosyphonActive ? 'text-slate-950 animate-spin' : 'text-sky-400'}`} />
                      <span>{thermosyphonActive ? '❄️ Pack Snow: ON' : '❄️ Pack Igloo Snow'}</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Quick Climate Scenarios Buttons */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase font-bold tracking-wider text-slate-400 flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5 text-amber-400" />
                  <span>
                    Interactive{' '}
                    {environment === 'farm'
                      ? 'Agricultural'
                      : environment === 'polar'
                      ? 'Cryospheric'
                      : 'Oceanographic'}{' '}
                    Presets (Click to Test)
                  </span>
                </span>
                <span className="text-[9px] font-mono text-cyan-400">
                  Instant Response
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {(environment === 'farm' ? FARM_PRESETS : POLAR_PRESETS).map((p) => (
                  <button
                    key={p.name}
                    onClick={() => {
                      soundFx.playTick();
                      setIsSyncedToGlobe(false);
                      setTemperature(p.temp);
                      setHumidity(p.hum);
                      setWindSpeed(p.wind);
                    }}
                    className="p-2 rounded-xl bg-slate-900/90 hover:bg-slate-850 border border-slate-800 hover:border-cyan-500/50 text-left transition-all cursor-pointer group flex flex-col justify-between"
                  >
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span className="text-xs font-bold text-white group-hover:text-cyan-300 truncate">
                        {p.name}
                      </span>
                      <span className={`text-[9px] font-mono px-1.5 py-0.2 rounded border shrink-0 ${p.tagColor}`}>
                        {p.tag}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-400 line-clamp-1">
                      {p.desc}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* ========================================================================= */}
          {/* RIGHT COLUMN: INTERACTIVE SLIDERS & REAL-TIME AI PREDICTION (5 COLS)     */}
          {/* ========================================================================= */}
          <div className="lg:col-span-5 flex flex-col gap-3.5">
            {/* Sliders Control Card */}
            <div className="p-4 rounded-2xl bg-slate-950/90 border border-slate-800 space-y-3.5">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <div className="flex items-center gap-1.5 text-xs font-mono font-bold uppercase tracking-wider text-white">
                  <Activity className="w-4 h-4 text-cyan-400" />
                  <span>
                    {environment === 'farm'
                      ? 'Farm Microclimate Controls'
                      : 'Polar Weather Controls'}
                  </span>
                </div>
                <button
                  onClick={() => {
                    soundFx.playTick();
                    if (environment === 'farm' || globeSnapshot.isGlobeConnected) {
                      setTemperature(globeSnapshot.temperatureC);
                      setHumidity(globeSnapshot.humidityPct);
                      setWindSpeed(globeSnapshot.windSpeedMs);
                      setIsSyncedToGlobe(true);
                      if (environment === 'farm') {
                        setCropType(globeSnapshot.recommendedCrop);
                        setShelterbeltActive(false);
                        setManualGrowthStage(3);
                      } else {
                        setAlbedoBoosterActive(false);
                        setThermosyphonActive(false);
                      }
                    } else {
                      setTemperature(-18);
                      setHumidity(65);
                      setWindSpeed(6);
                      setAlbedoBoosterActive(false);
                      setThermosyphonActive(false);
                      setIsSyncedToGlobe(false);
                    }
                  }}
                  className="text-[10px] font-mono text-cyan-400 hover:underline cursor-pointer flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{environment === 'farm' || globeSnapshot.isGlobeConnected ? 'Reset to Globe Baseline' : 'Reset Baseline'}</span>
                </button>
              </div>

              {/* Slider 1: Temperature */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-slate-300 flex items-center gap-1">
                    <Thermometer className="w-3.5 h-3.5 text-amber-400" />
                    <span>Surface Air Temperature:</span>
                  </span>
                  <strong className="text-amber-300 font-bold">
                    {temperature}°C <span className="text-slate-400 font-normal">({(temperature * 1.8 + 32).toFixed(1)}°F)</span>
                  </strong>
                </div>
                <input
                  type="range"
                  min={environment === 'farm' ? -10 : -50}
                  max={environment === 'farm' ? 50 : 15}
                  step={0.5}
                  value={temperature}
                  onChange={(e) => {
                    setIsSyncedToGlobe(false);
                    setTemperature(parseFloat(e.target.value));
                  }}
                  className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-400 touch-pan-x"
                  style={{ touchAction: 'pan-x' }}
                />
                <div className="flex justify-between text-[9px] font-mono text-slate-500">
                  <span>{environment === 'farm' ? '-10°C (Frost)' : '-50°C (Glacial Cryo)'}</span>
                  <span className="text-emerald-400 font-bold">
                    {environment === 'farm' ? '22°C (Optimal Growth)' : '0°C (Thaw Threshold)'}
                  </span>
                  <span>{environment === 'farm' ? '50°C (Inferno)' : environment === 'polar' ? '+15°C (Heatwave)' : '38°C (Extreme Bleaching)'}</span>
                </div>
              </div>

              {/* Slider 2: Relative Humidity */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-slate-300 flex items-center gap-1">
                    <Droplets className="w-3.5 h-3.5 text-cyan-400" />
                    <span>
                      {environment === 'farm'
                        ? 'Relative Humidity:'
                        : environment === 'polar'
                        ? 'Snow Moisture Saturation:'
                        : 'Maritime Boundary Layer Humidity:'}
                    </span>
                  </span>
                  <strong className="text-cyan-300 font-bold">
                    {humidity}% RH
                  </strong>
                </div>
                <input
                  type="range"
                  min={environment === 'farm' ? 5 : environment === 'polar' ? 10 : 30}
                  max={100}
                  step={1}
                  value={humidity}
                  onChange={(e) => {
                    setIsSyncedToGlobe(false);
                    setHumidity(parseFloat(e.target.value));
                  }}
                  className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400 touch-pan-x"
                  style={{ touchAction: 'pan-x' }}
                />
                <div className="flex justify-between text-[9px] font-mono text-slate-500">
                  <span>{environment === 'farm' ? '5% (Bone-Dry)' : '10% (Polar Desert)'}</span>
                  <span className="text-emerald-400 font-bold">65% (Equilibrium)</span>
                  <span>{environment === 'farm' ? '100% (Saturation)' : '100% (Blizzard)'}</span>
                </div>
              </div>

              {/* Slider 3: Wind Speed */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-slate-300 flex items-center gap-1">
                    <Wind className="w-3.5 h-3.5 text-teal-400" />
                    <span>
                      {environment === 'farm'
                        ? '10m Wind Speed:'
                        : 'Katabatic Wind Speed:'}
                    </span>
                  </span>
                  <strong className="text-teal-300 font-bold">
                    {windSpeed} m/s <span className="text-slate-400 font-normal">({(windSpeed * 3.6).toFixed(0)} km/h)</span>
                  </strong>
                </div>
                <input
                  type="range"
                  min={0}
                  max={environment === 'farm' ? 40 : 50}
                  step={0.5}
                  value={windSpeed}
                  onChange={(e) => {
                    setIsSyncedToGlobe(false);
                    setWindSpeed(parseFloat(e.target.value));
                  }}
                  className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-teal-400 touch-pan-x"
                  style={{ touchAction: 'pan-x' }}
                />
                <div className="flex justify-between text-[9px] font-mono text-slate-500">
                  <span>0 m/s (Beaufort 0: Calm)</span>
                  <span className="text-emerald-400 font-bold">
                    {environment === 'farm' ? '3.5 m/s (Gentle)' : '6 m/s (Moderate)'}
                  </span>
                  <span>{environment === 'farm' ? '40 m/s (Gale)' : '50 m/s (Blizzard)'}</span>
                </div>
              </div>

              {/* Target Selector (Crops vs Polar Biomes) */}
              <div className="pt-1">
                <label className="text-[10px] font-mono uppercase font-bold text-slate-400 block mb-1">
                  {environment === 'farm'
                    ? 'Target Crop Selection (Apple Trees, Wheat, Corn, Grapes):'
                    : 'Target Cryosphere Biome:'}
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {environment === 'farm'
                    ? CROP_OPTIONS.map((opt) => {
                        const isSelected = cropType === opt.id;
                        return (
                          <button
                            key={opt.id}
                            onClick={() => {
                              soundFx.playTick();
                              setCropType(opt.id);
                            }}
                            className={`p-2 rounded-lg text-xs font-mono flex items-center justify-between gap-1.5 border transition-all cursor-pointer whitespace-nowrap ${
                              isSelected
                                ? 'bg-cyan-950/80 border-cyan-400 text-cyan-200 font-bold shadow-sm'
                                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                            }`}
                          >
                            <span className="flex items-center gap-1.5 truncate">
                              <span>{opt.icon}</span>
                              <span className="truncate text-[11px]">{opt.label}</span>
                            </span>
                            <span className="text-[9px] text-slate-500 hidden sm:inline italic truncate">
                              {opt.scientificName}
                            </span>
                          </button>
                        );
                      })
                    : POLAR_BIOME_OPTIONS.map((opt) => {
                        const isSelected = polarBiome === opt.id;
                        return (
                          <button
                            key={opt.id}
                            onClick={() => {
                              soundFx.playTick();
                              setPolarBiome(opt.id);
                            }}
                            className={`p-1.5 rounded-lg text-xs font-mono flex items-center gap-1.5 border transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-cyan-950/80 border-cyan-400 text-cyan-200 font-bold'
                                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                            }`}
                          >
                            <span>{opt.icon}</span>
                            <span className="truncate text-[11px]">{opt.label}</span>
                          </button>
                        );
                      })}
                </div>
              </div>

              {/* Farm Only: Interactive Plant Growth Stage Time-Lapse Slider */}
              {environment === 'farm' && (
                <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                  <div className="flex justify-between text-xs font-mono">
                    <span className="text-emerald-300 font-bold flex items-center gap-1">
                      <Sprout className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Visual Crop Phenology Stage:</span>
                    </span>
                    <strong className="text-white">Stage {manualGrowthStage}/4</strong>
                  </div>
                  <div className="grid grid-cols-4 gap-1 text-[9px] font-mono text-center">
                    {[
                      '🌱 Seedling',
                      '🌿 Vegetative',
                      cropType === 'Apple Trees' ? '🌸 Blossom' : cropType === 'Grapes' ? '🍇 Veraison' : '🌾 Flowering',
                      cropType === 'Apple Trees' ? '🍎 Harvest' : cropType === 'Grapes' ? '🍷 Ripe Fruit' : '✨ Mature',
                    ].map((st, sIdx) => (
                      <button
                        key={st}
                        onClick={() => {
                          soundFx.playTick();
                          setManualGrowthStage(sIdx + 1);
                        }}
                        className={`py-1 rounded border transition-all cursor-pointer whitespace-nowrap ${
                          manualGrowthStage === sIdx + 1
                            ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200 font-bold'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Primary Gemini AI Action Button */}
              <button
                onClick={() => {
                  soundFx.playPredictionAlert();
                  executePrediction();
                }}
                disabled={isLoadingAi}
                className={`w-full py-2.5 px-4 rounded-xl text-white font-mono text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-lg ${
                  environment === 'farm'
                    ? 'bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 hover:from-emerald-500 shadow-emerald-500/25'
                    : environment === 'polar'
                    ? 'bg-gradient-to-r from-sky-600 via-indigo-600 to-cyan-600 hover:from-sky-500 shadow-sky-500/25'
                    : 'bg-gradient-to-r from-blue-600 via-teal-600 to-cyan-500 hover:from-blue-500 shadow-blue-500/25'
                }`}
              >
                <Sparkles className={`w-4 h-4 text-cyan-200 ${isLoadingAi ? 'animate-spin' : ''}`} />
                <span>
                  {isLoadingAi
                    ? 'Gemini AI Calculating...'
                    : `Re-Analyze with Gemini AI (${environment === 'farm' ? 'Agronomy' : environment === 'polar' ? 'Glaciology' : 'Oceanography'})`}
                </span>
              </button>
            </div>

            {/* AI Prediction & Narrative Results Card */}
            <div className="p-4 rounded-2xl bg-slate-950/95 border border-cyan-500/30 space-y-3 font-sans">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-cyan-400" />
                  <span className="text-xs font-mono font-bold uppercase tracking-wider text-white">
                    {environment === 'farm'
                      ? 'NASA Agronomic AI Prediction'
                      : environment === 'polar'
                      ? 'NASA Cryospheric AI Prediction'
                      : 'NOAA / NASA Oceanographic AI Prediction'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[9px] font-mono text-cyan-300 bg-cyan-950/60 px-2 py-0.5 rounded border border-cyan-700/50">
                    {globeSnapshot.flagEmoji} {globeSnapshot.placeName} · {MONTH_SHORT[selectedMonth - 1]} {selectedYear}
                  </span>
                  <span className="text-[9px] font-mono text-emerald-400 bg-emerald-950/50 px-2 py-0.5 rounded border border-emerald-800/50">
                    Live Reactive
                  </span>
                </div>
              </div>

              {/* Story Narrative */}
              <div className="space-y-1.5">
                <h4 className="text-sm font-bold text-cyan-300">
                  {environment === 'farm'
                    ? farmPrediction?.title || 'Ecological Agricultural Impact'
                    : polarPrediction?.title || 'Cryosphere & Glacial Impact'}
                </h4>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {environment === 'farm'
                    ? farmPrediction?.plainEnglishStory || 'Adjust temperature, humidity, and wind above to simulate real-time agricultural response.'
                    : polarPrediction?.plainEnglishStory || 'Adjust sub-zero temperature, snow moisture, and katabatic winds to simulate glacial calving and albedo.'}
                </p>
              </div>

              {/* Biophysical Metrics Grid (Differences between Farm vs Polar) */}
              {environment === 'farm' ? (
                <div className="space-y-2 pt-1">
                  <div className="p-2 bg-slate-900/90 rounded-lg border border-cyan-800/40 text-[10px] font-mono flex items-center justify-between gap-2">
                    <span className="text-slate-400 uppercase">Botanical Response:</span>
                    <strong className="text-cyan-300 text-right">{localFarmTelemetry.cropStressNote}</strong>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[10px] font-mono">
                    <div className="p-2 bg-slate-900/80 rounded-lg border border-slate-800">
                      <span className="text-slate-400 block text-[9px] uppercase">Daily Growth Rate</span>
                      <strong className="text-emerald-400">+{currentGrowthRate} cm/day</strong>
                      <span className="text-slate-500 block text-[8px]">GDD: {localFarmTelemetry.gdd}°C-d</span>
                    </div>
                    <div className="p-2 bg-slate-900/80 rounded-lg border border-slate-800">
                      <span className="text-slate-400 block text-[9px] uppercase">Vapor Pressure Deficit</span>
                      <strong className={currentVpd > 2.2 ? 'text-amber-400' : 'text-emerald-300'}>{currentVpd} kPa</strong>
                      <span className="text-slate-500 block text-[8px]">{currentVpd > 2.2 ? 'High thirst' : 'Balanced'}</span>
                    </div>
                    <div className="p-2 bg-slate-900/80 rounded-lg border border-slate-800">
                      <span className="text-slate-400 block text-[9px] uppercase">Evaporation Flux & ΔT</span>
                      <strong className={localFarmTelemetry.evapRateMmDay >= 4.2 ? 'text-amber-400' : 'text-cyan-300'}>
                        {localFarmTelemetry.evapRateMmDay} mm/day ({localFarmTelemetry.effectiveTempAnomalyC >= 0 ? '+' : ''}{localFarmTelemetry.effectiveTempAnomalyC.toFixed(1)}°C)
                      </strong>
                      <span className="text-slate-500 block text-[8px]">Soil moisture loss anomaly particle stream</span>
                    </div>
                    <div className="p-2 bg-slate-900/80 rounded-lg border border-slate-800">
                      <span className="text-slate-400 block text-[9px] uppercase">Frost Stress Index</span>
                      <strong className={localFarmTelemetry.frostStressPct >= 35 ? 'text-sky-300' : 'text-slate-300'}>
                        {localFarmTelemetry.frostStressPct}% Cryo-Risk
                      </strong>
                      <span className="text-slate-500 block text-[8px]">
                        {localFarmTelemetry.frostStressPct >= 35 ? 'Active ice-nucleation stress' : globeSnapshot.frostAnomalyNote}
                      </span>
                    </div>
                    <div className="p-2 bg-slate-900/80 rounded-lg border border-slate-800">
                      <span className="text-slate-400 block text-[9px] uppercase">Soil Horizon Status</span>
                      <strong className={localFarmTelemetry.soilMoisturePct <= 24 ? 'text-amber-400' : localFarmTelemetry.soilMoisturePct >= 82 ? 'text-cyan-300' : 'text-emerald-300'}>
                        {localFarmTelemetry.soilMoisturePct}% Moisture · {localFarmTelemetry.soilTempC}°C
                      </strong>
                      <span className="text-slate-500 block text-[8px]">{localFarmTelemetry.soilLabel}</span>
                    </div>
                    <div className="p-2 bg-slate-900/80 rounded-lg border border-slate-800">
                      <span className="text-slate-400 block text-[9px] uppercase">Clouds & Wind Shear</span>
                      <strong className={effectiveWind >= 18 ? 'text-rose-400' : 'text-sky-300'}>
                        {localFarmTelemetry.cloudCoverPct}% Cloud · {effectiveWind.toFixed(1)} m/s
                      </strong>
                      <span className="text-slate-500 block text-[8px]">Stem bend angle: {localFarmTelemetry.windDeflection}°</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2 text-[10px] font-mono pt-1">
                  <div className="p-2 bg-slate-900/80 rounded-lg border border-slate-800">
                    <span className="text-slate-400 block text-[9px] uppercase">Surface Albedo</span>
                    <strong className={currentAlbedo >= 0.7 ? 'text-emerald-400' : 'text-rose-400'}>{currentAlbedo}</strong>
                    <span className="text-slate-500 block text-[8px]">{currentAlbedo >= 0.7 ? 'High reflection' : 'Heat absorption'}</span>
                  </div>
                  <div className="p-2 bg-slate-900/80 rounded-lg border border-slate-800">
                    <span className="text-slate-400 block text-[9px] uppercase">Katabatic Wind Chill</span>
                    <strong className="text-sky-300">{currentWindChill}°C</strong>
                    <span className="text-slate-500 block text-[8px]">Convective frost risk</span>
                  </div>
                  <div className="p-2 bg-slate-900/80 rounded-lg border border-slate-800">
                    <span className="text-slate-400 block text-[9px] uppercase">Calving Risk</span>
                    <strong className={currentCalvingRisk >= 40 ? 'text-rose-400' : 'text-emerald-300'}>{currentCalvingRisk}%</strong>
                    <span className="text-slate-500 block text-[8px]">Melt rate: {localPolarTelemetry.meltRateCmMonth} cm/mo</span>
                  </div>
                  <div className="p-2 bg-slate-900/80 rounded-lg border border-slate-800">
                    <span className="text-slate-400 block text-[9px] uppercase">Permafrost Thaw</span>
                    <strong className={localPolarTelemetry.permafrostThawCm > 50 ? 'text-amber-400' : 'text-slate-300'}>
                      {localPolarTelemetry.permafrostThawCm} cm
                    </strong>
                    <span className="text-slate-500 block text-[8px]">Methane: {localPolarTelemetry.methaneFluxMgDay} mg/m²</span>
                  </div>
                </div>
              )}

              {/* Actionable Recommendations (Farmer Advice vs Polar Research Advice) */}
              <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                <span className="text-[10px] font-mono uppercase font-bold text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>
                    {environment === 'farm'
                      ? 'Agronomic Recommendations:'
                      : 'Polar Research Protocols:'}
                  </span>
                </span>
                <ul className="space-y-1 text-xs text-slate-300">
                  {(environment === 'farm'
                    ? farmPrediction?.farmerAdvice || [
                        'Maintain drip irrigation cycles during night to optimize transpiration.',
                        'Erect multi-row shelterbelts to protect elongating stalks from lodging.',
                        'Monitor soil moisture sensors to ensure active root zone aeration.'
                      ]
                    : polarPrediction?.researchAdvice || [
                        'Deploy automated oceanographic CTD gliders to measure basal ice shelf melt.',
                        'Maintain satellite radar interferometry monitoring of grounding line migration.',
                        'Sustain continuous eddy-covariance atmospheric methane flux sensor towers.'
                      ]
                  ).map((adv: string, idx: number) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <span className="text-cyan-400 mt-0.5">•</span>
                      <span>{adv}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* FOOTER BAR                                                                */}
        {/* ========================================================================= */}
        <div className="px-5 py-3 border-t border-slate-800/80 bg-slate-950 flex items-center justify-between text-xs font-mono text-slate-400 shrink-0">
          <div className="flex items-center gap-2">
            <Info className="w-3.5 h-3.5 text-cyan-400" />
            <span>
              {environment === 'farm'
                ? 'Agricultural simulator modeled with FAO-56 Penman-Monteith, GDD, and Medlyn stomatal equations.'
                : 'Polar cryosphere simulator modeled with NOAA Siple-Passel wind chill, ice shelf albedo, and calving thermodynamics.'}
            </span>
          </div>
          <button
            onClick={() => {
              soundFx.playTick();
              onClose();
            }}
            className="px-4 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold transition-colors cursor-pointer border border-slate-800"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
