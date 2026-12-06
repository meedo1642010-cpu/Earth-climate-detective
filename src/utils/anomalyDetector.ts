/**
 * Earth Climate Detective - Critical Climate Anomaly Detection System
 * Detects significant climate anomaly spikes, ice collapses, and tipping points
 * across historical NASA observations (2000-2026) and AI projections (2027-2040).
 */

import { CriticalAnomalyAlert } from '../types/climate';
import { AppLanguage } from '../types/units';
import { NASA_CLIMATE_REGIONS } from '../data/nasaClimateData';
import { localizeHotspot } from '../i18n/climateDataAr';

// What this does: A list of famous climate events and danger milestones from 2000 to 2040 (like Arctic ice drops and +1.5°C years).
// On the website: Gives the alert popups real facts, dates, and coordinates when you travel through time.
// Used as: The data catalog for the Climate Alerts list and popup notifications.
export const CRITICAL_ANOMALY_MILESTONES: CriticalAnomalyAlert[] = [
  {
    id: 'anomaly-arctic-2007',
    year: 2007,
    month: 9,
    title: 'Arctic Sea Ice Steep Historic Drop',
    locationName: 'Arctic Ocean Sea Ice Pack',
    domain: 'Cryosphere',
    severity: 'critical',
    metricName: 'Sea Ice Minimum Extent',
    metricValue: '4.28 Million km²',
    baselineComparison: '-24% below 1979-2000 climatological mean',
    thresholdBreached: 'Sub-4.5M km² threshold first breached in satellite record',
    summary: 'A dramatic late-summer melting surge driven by anomalous dipole atmospheric pressure triggered unprecedented multi-year ice loss.',
    physicalDriver: 'Anomalous clockwise wind circulation advecting warm Pacific air combined with early melt-pond albedo drop.',
    lat: 76.5,
    lng: -15.0,
    regionId: 'arctic-sea-ice',
    isAiPrediction: false,
    categoryIcon: 'ice',
  },
  {
    id: 'anomaly-amazon-2010',
    year: 2010,
    month: 10,
    title: 'Amazon Once-in-a-Century Megadrought',
    locationName: 'Amazon Rainforest Biome',
    domain: 'Biosphere',
    severity: 'extreme',
    metricName: 'Canopy Moisture & Biomass Deficit',
    metricValue: '88.5 Index Points',
    baselineComparison: 'Lowest river stages on Rio Negro in 108 years',
    thresholdBreached: 'Severe hydrological stress across > 3 million km²',
    summary: 'Warm tropical North Atlantic sea surface temperatures displaced the ITCZ rain belt, causing widespread canopy desiccation and severe wildfire outbreaks.',
    physicalDriver: 'North Atlantic sea surface temperature anomaly creating strong atmospheric subsidence over western Amazonia.',
    lat: -3.46,
    lng: -62.21,
    regionId: 'amazon-basin',
    isAiPrediction: false,
    categoryIcon: 'forest',
  },
  {
    id: 'anomaly-arctic-2012',
    year: 2012,
    month: 9,
    title: 'Historic All-Time Record Arctic Sea Ice Collapse',
    locationName: 'Arctic Ocean Sea Ice Pack',
    domain: 'Cryosphere',
    severity: 'tipping-point',
    metricName: 'September Minimum Extent',
    metricValue: '3.41 Million km²',
    baselineComparison: '-49% below 1979-2000 baseline average',
    thresholdBreached: 'All-time lowest sea ice extent recorded in modern satellite history',
    summary: 'A powerful August Arctic cyclone tore through the weakened, thin ice pack, driving rapid fragmentation and ocean heat absorption.',
    physicalDriver: 'Great Arctic Cyclone of 2012 broken up already thin 1st-year ice, accelerating bottom melt through solar-heated ocean waters.',
    lat: 78.0,
    lng: -18.0,
    regionId: 'arctic-sea-ice',
    isAiPrediction: false,
    categoryIcon: 'ice',
  },
  {
    id: 'anomaly-global-2016',
    year: 2016,
    month: 7,
    title: 'Super El Niño Planetary Heatwave Spike',
    locationName: 'Global Troposphere & Ocean Surface',
    domain: 'Atmosphere',
    severity: 'critical',
    metricName: 'Global Mean Surface Anomaly',
    metricValue: '+1.28°C above pre-industrial',
    baselineComparison: '+0.32°C jump over the prior decade mean',
    thresholdBreached: 'First calendar year reaching sustained 1.2°C thermal anomaly',
    summary: 'A record-strength Pacific El Niño coupled with relentless greenhouse forcing produced simultaneous marine heatwaves and worldwide coral bleaching.',
    physicalDriver: 'Equatorial Pacific thermocline release combined with record atmospheric CO₂ concentrations exceeding 404 ppm.',
    lat: 1.5,
    lng: 140.0,
    regionId: 'great-barrier-reef',
    isAiPrediction: false,
    categoryIcon: 'heat',
  },
  {
    id: 'anomaly-sst-2023',
    year: 2023,
    month: 8,
    title: 'Category 5 North Atlantic Marine Heatwave',
    locationName: 'North Atlantic Subpolar Gyre',
    domain: 'Ocean Heat',
    severity: 'tipping-point',
    metricName: 'Sea Surface Temperature Anomaly',
    metricValue: '+1.82°C Anomaly',
    baselineComparison: 'Over 4.5 standard deviations above 1981-2010 mean',
    thresholdBreached: 'Highest North Atlantic sea surface temperatures ever recorded',
    summary: 'Weaker Saharan dust shielding, subdued subtropical winds, and deep-ocean heat emergence sparked an unprecedented marine heatwave.',
    physicalDriver: 'Extremely weak trade winds reduced evaporative cooling, coupled with minimal mineral dust aerosol reflection across the tropical Atlantic.',
    lat: 53.2,
    lng: -35.4,
    regionId: 'north-atlantic-sst',
    isAiPrediction: false,
    categoryIcon: 'ocean',
  },
  {
    id: 'anomaly-global-2024',
    year: 2024,
    month: 7,
    title: 'Historic First 12-Month +1.5°C Breach',
    locationName: 'Planetary Climate System',
    domain: 'Atmosphere',
    severity: 'critical',
    metricName: 'Annual Global Thermal Anomaly',
    metricValue: '+1.54°C above pre-industrial baseline',
    baselineComparison: 'Hottest 12 consecutive months in 175-year instrumental record',
    thresholdBreached: 'First single year exceeding the Paris 1.5°C threshold',
    summary: 'Unprecedented simultaneous ocean heat anomalies and record atmospheric temperatures drove extraordinary continental wildfire seasons across Canada and Greece.',
    physicalDriver: 'Global greenhouse gas forcing reaching 425 ppm CO₂ alongside suppressed sulfur cooling aerosols from shipping regulations.',
    lat: 38.0,
    lng: 23.7,
    regionId: 'north-atlantic-sst',
    isAiPrediction: false,
    categoryIcon: 'heat',
  },
  {
    id: 'anomaly-paris-2028',
    year: 2028,
    month: 7,
    title: 'Sustained Multi-Model Paris 1.5°C Breach',
    locationName: 'Global Climate Envelope',
    domain: 'Atmosphere',
    severity: 'tipping-point',
    metricName: '5-Year Rolling Temperature Anomaly',
    metricValue: '+1.52°C above 1850-1900 baseline',
    baselineComparison: 'Sustained shift rather than single-year El Niño excursion',
    thresholdBreached: 'IPCC AR6 multi-model ensemble consensus Paris limit permanently passed',
    summary: 'AI climate simulation confirms global mean surface temperature enters permanent overshoot trajectory under current SSP2-4.5 emissions trajectory.',
    physicalDriver: 'Cumulative carbon budget exhaustion combined with thermal inertia from upper 2,000 meters of oceanic heat content.',
    lat: 25.0,
    lng: 45.0,
    isAiPrediction: true,
    categoryIcon: 'heat',
  },
  {
    id: 'anomaly-arctic-2030',
    year: 2030,
    month: 9,
    title: 'Arctic Multi-Year Perennial Ice Collapse',
    locationName: 'Arctic Ocean Sea Ice Pack',
    domain: 'Cryosphere',
    severity: 'critical',
    metricName: 'September Sea Ice Extent',
    metricValue: '3.72 Million km²',
    baselineComparison: '-46% compared to year 2000 baseline extent',
    thresholdBreached: 'Sub-3.8M km² threshold; multi-year thick ice under 15% of pack',
    summary: 'The venerable thick multi-year ice pack that previously survived decades of summer melt is almost entirely replaced by fragile seasonal first-year sheet.',
    physicalDriver: 'Positive ice-albedo feedback where solar absorption into ice-free waters delays autumn freeze-up by nearly 4 weeks.',
    lat: 77.5,
    lng: -20.0,
    regionId: 'arctic-sea-ice',
    isAiPrediction: true,
    categoryIcon: 'ice',
  },
  {
    id: 'anomaly-amazon-2032',
    year: 2032,
    month: 9,
    title: 'Southern Amazon Savannization Onset',
    locationName: 'Amazon Rainforest Biome',
    domain: 'Biosphere',
    severity: 'tipping-point',
    metricName: 'Canopy Biomass Degradation Index',
    metricValue: '75.2 Index Points (-24.8% loss)',
    baselineComparison: 'Loss exceeds Lovejoy-Nobre 20-25% biome tipping threshold',
    thresholdBreached: 'Irreversible savanna transition triggered in southeastern Amazonia',
    summary: 'Deforestation fragmentation and recurring droughts permanently suppress the atmospheric "flying rivers", initiating transition from closed canopy to degraded shrubland.',
    physicalDriver: 'Canopy transpiration feedback failure: the forest no longer produces enough atmospheric moisture to generate its own rainfall.',
    lat: -3.46,
    lng: -62.21,
    regionId: 'amazon-basin',
    isAiPrediction: true,
    categoryIcon: 'forest',
  },
  {
    id: 'anomaly-reef-2033',
    year: 2033,
    month: 2,
    title: 'Great Barrier Reef Mass Bleaching Extinction Level',
    locationName: 'Great Barrier Reef Marine Park',
    domain: 'Ocean Heat',
    severity: 'critical',
    metricName: 'Degree Heating Weeks (DHW)',
    metricValue: '10.8 °C-weeks',
    baselineComparison: '3x higher than 2016-2017 catastrophic bleaching events',
    thresholdBreached: 'Over 88% of northern and central reef sectors undergo severe mortality',
    summary: 'Extreme prolonged marine heat stress forces corals to expel symbiotic zooxanthellae, leading to structural carbonate reef degradation.',
    physicalDriver: 'Coral Sea surface temperatures exceeding the climatological maximum monthly mean by +2.2°C for over 8 consecutive weeks.',
    lat: -18.28,
    lng: 147.7,
    regionId: 'great-barrier-reef',
    isAiPrediction: true,
    categoryIcon: 'ocean',
  },
  {
    id: 'anomaly-arctic-2035',
    year: 2035,
    month: 9,
    title: 'Impending Arctic "Blue Ocean Event" Alert',
    locationName: 'Arctic Basin & Central Arctic Ocean',
    domain: 'Cryosphere',
    severity: 'tipping-point',
    metricName: 'September Minimum Sea Ice Extent',
    metricValue: '3.12 Million km²',
    baselineComparison: '-55% below 2000 levels (< 1.8 M km² of central ice)',
    thresholdBreached: 'Approaching definition of seasonally ice-free Arctic (< 1.0 M km² threshold)',
    summary: 'Central Arctic Ocean navigability opens fully in late August, absorbing millions of gigajoules of solar radiation directly into dark seawater.',
    physicalDriver: 'Virtually zero 3-year or older sea ice remaining; Atlantic water layer shoaling upwards melts ice base from below.',
    lat: 82.0,
    lng: 0.0,
    regionId: 'arctic-sea-ice',
    isAiPrediction: true,
    categoryIcon: 'ice',
  },
  {
    id: 'anomaly-antarctic-2038',
    year: 2038,
    month: 1,
    title: 'West Antarctic Grounding Line Instability (MISI)',
    locationName: 'Pine Island & Thwaites Glacier Sills',
    domain: 'Cryosphere',
    severity: 'critical',
    metricName: 'Annual Ice Discharge Rate',
    metricValue: '168.4 Gigatons / Year',
    baselineComparison: '+115% increase in discharge velocity since 2000',
    thresholdBreached: 'Un-grounding beyond retrograde bedrock slope sill',
    summary: 'Circumpolar Deep Water intrusion dissolves the grounding line from beneath the floating ice shelf, driving self-sustaining ice retreat into deep interior basins.',
    physicalDriver: 'Warm saline ocean currents entering beneath ice shelves where submarine bedrock slopes downward toward glacier interiors.',
    lat: -75.1,
    lng: -100.0,
    regionId: 'antarctic-ice-shelf',
    isAiPrediction: true,
    categoryIcon: 'ice',
  },
  {
    id: 'anomaly-global-2040',
    year: 2040,
    month: 7,
    title: 'Global Thermal Anomaly Approaching +2.05°C',
    locationName: 'Planetary Biosphere & Ocean Basins',
    domain: 'Atmosphere',
    severity: 'tipping-point',
    metricName: 'Planetary Warming Above 1850 Baseline',
    metricValue: '+2.08°C Anomaly',
    baselineComparison: '+0.80°C higher than year 2016 record',
    thresholdBreached: 'Critical +2.0°C planetary safety threshold surpassed',
    summary: 'Compound climate extremes: simultaneous synchronous crop failure risks in temperate breadbaskets and pervasive Mediterranean summer heat domes.',
    physicalDriver: 'Cumulative carbon feedback loops from permafrost thaw and degraded tropical sinks compounding human industrial emissions.',
    lat: 35.0,
    lng: 135.0,
    isAiPrediction: true,
    categoryIcon: 'heat',
  },
];

type AnomalyArTranslation = Pick<
  CriticalAnomalyAlert,
  | 'title'
  | 'locationName'
  | 'metricName'
  | 'metricValue'
  | 'baselineComparison'
  | 'thresholdBreached'
  | 'summary'
  | 'physicalDriver'
>;

export const CRITICAL_ANOMALY_MILESTONES_AR: Record<string, AnomalyArTranslation> = {
  'anomaly-arctic-2007': {
    title: 'انهيار تاريخي حاد في الجليد البحري القطبي',
    locationName: 'غطاء الجليد البحري في المحيط المتجمد الشمالي',
    metricName: 'الحد الأدنى لمدى الجليد البحري',
    metricValue: '4.28 مليون كم²',
    baselineComparison: '-24% دون المتوسط المناخي 1979–2000',
    thresholdBreached: 'تجاوز عتبة ما دون 4.5 مليون كم² لأول مرة في سجل الأقمار الصناعية',
    summary: 'تسبب اندفاع ذوبان دراماتيكي أواخر الصيف بفعل شذوذ الضغط الجوي ثنائي القطب في خسارة غير مسبوقة للجليد متعدد السنوات.',
    physicalDriver: 'دوران ريحي غير معتاد باتجاه عقارب الساعة دفع هواءً دافئاً من المحيط الهادئ مع انخفاض مبكر لانعكاسية برك الذوبان.',
  },
  'anomaly-amazon-2010': {
    title: 'جفاف الأمازون الأعظم الذي يحدث مرة كل قرن',
    locationName: 'النظام الحيوي لغابات الأمازون المطيرة',
    metricName: 'عجز رطوبة الظلة الحرجية والكتلة الحيوية',
    metricValue: '88.5 نقطة مؤشر',
    baselineComparison: 'أدنى مناسيب لنهر ريو نيغرو خلال 108 أعوام',
    thresholdBreached: 'إجهاد هيدرولوجي حاد عبر مساحة تتجاوز 3 ملايين كم²',
    summary: 'دفع دفء سطح مياه شمال الأطلسي المداري حزام أمطار منطقة التقارب المدارية بعيداً، مسبباً جفافاً واسعاً للغطاء الشجري وحرائق غابات عارمة.',
    physicalDriver: 'شذوذ حرارة سطح بحر شمال الأطلسي ولّد هبوطاً هوائياً جافاً قوياً فوق غرب الأمازون.',
  },
  'anomaly-arctic-2012': {
    title: 'الانهيار القياسي التاريخي الأشد للجليد البحري القطبي',
    locationName: 'غطاء الجليد البحري في المحيط المتجمد الشمالي',
    metricName: 'الحد الأدنى لمدى سبتمبر',
    metricValue: '3.41 مليون كم²',
    baselineComparison: '-49% دون متوسط خط الأساس 1979–2000',
    thresholdBreached: 'أدنى مدى للجليد البحري مسجل إطلاقاً في تاريخ الأقمار الصناعية الحديث',
    summary: 'مزق إعصار قطبي قوي في أغسطس الغطاء الجليدي الرقيق المتهالك، ما سرّع التفتت وامتصاص المحيط للحرارة الشمسية.',
    physicalDriver: 'فتّت الإعصار القطبي العظيم لعام 2012 الجليد الموسمي الرقيق، مسرّعاً الذوبان السفلي عبر مياه المحيط المسخّنة شمسياً.',
  },
  'anomaly-global-2016': {
    title: 'ذروة موجة الحر الكوكبية لظاهرة النينيو الفائقة',
    locationName: 'التروبوسفير العالمي وسطح المحيطات',
    metricName: 'شذوذ متوسط حرارة السطح العالمي',
    metricValue: '+1.28°C فوق مستوى ما قبل الصناعة',
    baselineComparison: 'قفزة بمقدار +0.32°C فوق متوسط العقد السابق',
    thresholdBreached: 'أول سنة تقويمية تصل إلى شذوذ حراري مستدام بمقدار 1.2°C',
    summary: 'اقتران ظاهرة النينيو القياسية في المحيط الهادئ مع الاحترار الدفيئي المستمر أنتج موجات حر بحرية متزامنة وابيضاضاً عالمياً للشعاب المرجانية.',
    physicalDriver: 'تحرر الحرارة من الطبقة الحرارية الاستوائية في المحيط الهادئ مع تجاوز تركيز ثاني أكسيد الكربون 404 جزء في المليون.',
  },
  'anomaly-sst-2023': {
    title: 'موجة حر بحرية من الفئة الخامسة في شمال الأطلسي',
    locationName: 'الدوامة شبه القطبية لشمال الأطلسي',
    metricName: 'شذوذ درجة حرارة سطح البحر',
    metricValue: 'شذوذ +1.82°C',
    baselineComparison: 'أكثر من 4.5 انحرافات معيارية فوق متوسط 1981–2010',
    thresholdBreached: 'أعلى درجات حرارة سطح بحر مسجلة إطلاقاً في شمال الأطلسي',
    summary: 'تزامن ضعف درع الغبار الصحراوي وخفوت الرياح شبه المدارية وانبعاث حرارة المحيط العميق لإشعال موجة حر بحرية غير مسبوقة.',
    physicalDriver: 'الضعف الحاد في الرياح التجارية قلّص التبريد بالتبخر مع انخفاض انعكاس الغبار المعدني عبر الأطلسي الاستوائي.',
  },
  'anomaly-global-2024': {
    title: 'أول اختراق تاريخي لعتبة +1.5°C لمدة 12 شهراً',
    locationName: 'النظام المناخي الكوكبي',
    metricName: 'الشذوذ الحراري العالمي السنوي',
    metricValue: '+1.54°C فوق خط أساس ما قبل الصناعة',
    baselineComparison: 'أحر 12 شهراً متتالياً في سجل القياسات الممتد 175 عاماً',
    thresholdBreached: 'أول عام منفرد يتجاوز عتبة باريس +1.5°C',
    summary: 'دفعت الشذوذات الحرارية البحرية المتزامنة والحرارة الجوية القياسية مواسم حرائق قارية هائلة عبر كندا واليونان.',
    physicalDriver: 'بلوغ التأثير الدفيئي 425 جزء في المليون من ثاني أكسيد الكربون مع انخفاض هباء الكبريت المبرّد بعد لوائح الشحن البحري.',
  },
  'anomaly-paris-2028': {
    title: 'اختراق مستدام متعدد النماذج لحد باريس +1.5°C',
    locationName: 'الغلاف المناخي العالمي',
    metricName: 'الشذوذ الحراري المتحرك لخمس سنوات',
    metricValue: '+1.52°C فوق خط أساس 1850–1900',
    baselineComparison: 'تحول مناخي مستدام وليس مجرد ذروة نينيو لعام واحد',
    thresholdBreached: 'تجاوز إجماع نماذج الهيئة الحكومية IPCC AR6 لحد باريس بشكل دائم',
    summary: 'تؤكد محاكاة المناخ بالذكاء الاصطناعي دخول متوسط حرارة السطح العالمي مسار تجاوز دائم تحت سيناريو الانبعاثات SSP2-4.5.',
    physicalDriver: 'استنفاد ميزانية الكربون التراكمية مع القصور الحراري لأعلى 2,000 متر من حرارة المحيطات.',
  },
  'anomaly-arctic-2030': {
    title: 'انهيار الجليد القطبي الدائم متعدد السنوات',
    locationName: 'غطاء الجليد البحري في المحيط المتجمد الشمالي',
    metricName: 'مدى الجليد البحري في سبتمبر',
    metricValue: '3.72 مليون كم²',
    baselineComparison: '-46% مقارنة بمدى خط أساس عام 2000',
    thresholdBreached: 'دون عتبة 3.8 مليون كم²؛ الجليد السميك متعدد السنوات أقل من 15%',
    summary: 'يكاد الغطاء الجليدي السميك الدائم الذي صمد لعقود يستبدل كلياً بصفائح موسمية هشة لسنة واحدة فقط.',
    physicalDriver: 'حلقة تغذية راجعة موجبة لبياض الجليد حيث يؤخر امتصاص الشمس في المياه المفتوحة التجمد الخريفي قرابة 4 أسابيع.',
  },
  'anomaly-amazon-2032': {
    title: 'بداية تحوّل جنوب الأمازون إلى سافانا',
    locationName: 'النظام الحيوي لغابات الأمازون المطيرة',
    metricName: 'مؤشر تدهور الكتلة الحيوية للظلة الشجرية',
    metricValue: '75.2 نقطة مؤشر (خسارة -24.8%)',
    baselineComparison: 'الخسارة تتجاوز عتبة لوفجوي-نوبري الحرجة (20–25%)',
    thresholdBreached: 'إطلاق تحول لا رجعة فيه إلى السافانا في جنوب شرق الأمازون',
    summary: 'تؤدي تجزئة إزالة الغابات والجفاف المتكرر إلى تعطيل «الأنهار الطائرة» الدائمة، ليبدأ تحول الغابة الكثيفة إلى شجيرات متدهورة.',
    physicalDriver: 'فشل التغذية الراجعة لنتح الأشجار: لم تعد الغابة تنتج رطوبة جوية كافية لتوليد أمطارها الخاصة.',
  },
  'anomaly-reef-2033': {
    title: 'ابيضاض جماعي بمستوى انقراض في الحاجز المرجاني العظيم',
    locationName: 'متنزه الحاجز المرجاني العظيم البحري',
    metricName: 'أسابيع التسخين الدرجية (DHW)',
    metricValue: '10.8 °C-أسابيع',
    baselineComparison: 'أعلى بثلاثة أضعاف من كارثة ابيضاض 2016–2017',
    thresholdBreached: 'أكثر من 88% من القطاعات الشمالية والوسطى للشعاب تتعرض لنفوق حاد',
    summary: 'يجبر الإجهاد الحراري البحري الممتد الشعاب على طرد الطحالب التكافلية، ما يؤدي إلى تدهور الهيكل الكربوني للشعاب.',
    physicalDriver: 'تجاوز حرارة سطح بحر المرجان الحد الأقصى الشهري المناخي بمقدار +2.2°C لأكثر من 8 أسابيع متواصلة.',
  },
  'anomaly-arctic-2035': {
    title: 'تنبيه اقتراب «حدث المحيط الأزرق» القطبي',
    locationName: 'حوض القطب الشمالي والمحيط المتجمد المركزي',
    metricName: 'الحد الأدنى لمدى الجليد البحري في سبتمبر',
    metricValue: '3.12 مليون كم²',
    baselineComparison: '-55% دون مستويات عام 2000 (< 1.8 مليون كم² في الوسط)',
    thresholdBreached: 'الاقتراب من تعريف القطب الخالي من الجليد صيفاً (< 1.0 مليون كم²)',
    summary: 'تنفتح الملاحة عبر وسط المحيط المتجمد الشمالي بالكامل أواخر أغسطس، مع امتصاص ملايين الجيجا جول من الإشعاع الشمسي في المياه الداكنة.',
    physicalDriver: 'انعدام شبه تام للجليد بعمر 3 سنوات فأكثر؛ وصعود طبقة المياه الأطلسية الدافئة يذيب قاعدة الجليد من الأسفل.',
  },
  'anomaly-antarctic-2038': {
    title: 'عدم استقرار خط الارتكاز لغرب أنتاركتيكا (MISI)',
    locationName: 'أعتاب نهر باين آيلاند وثوايتس الجليدية',
    metricName: 'معدل التصريف الجليدي السنوي',
    metricValue: '168.4 جيجا طن / سنة',
    baselineComparison: 'زيادة +115% في سرعة التصريف الجليدي منذ عام 2000',
    thresholdBreached: 'انفكاك الجليد عن العتبة الصخرية المائلة للخلف نحو الداخل',
    summary: 'يُذيب توغل المياه العميقة الدافئة خط الارتكاز من تحت الرف الجليدي العائم، دافعاً تراجعاً ذاتياً نحو الأحواض العميقة الداخلية.',
    physicalDriver: 'اندفاع تيارات محيطية مالحة دافئة أسفل الأرفف الجليدية حيث ينحدر قاع الصخر البحري نزولاً نحو قلب النهر الجليدي.',
  },
  'anomaly-global-2040': {
    title: 'اقتراب الشذوذ الحراري العالمي من +2.05°C',
    locationName: 'الغلاف الحيوي الكوكبي وأحواض المحيطات',
    metricName: 'الاحترار الكوكبي فوق خط أساس 1850',
    metricValue: 'شذوذ +2.08°C',
    baselineComparison: 'أعلى بمقدار +0.80°C من رقم عام 2016 القياسي',
    thresholdBreached: 'تجاوز عتبة الأمان الكوكبية الحرجة +2.0°C',
    summary: 'ظواهر مناخية مركبة: مخاطر فشل متزامن للمحاصيل في سلال الغذاء المعتدلة وقباب حرارية صيفية متفشية في المتوسط.',
    physicalDriver: 'حلقات التغذية الراجعة الكربونية التراكمية من ذوبان التربة الصقيعية وتدهور المصارف المدارية تضاعف الانبعاثات البشرية.',
  },
};

export function getLocalizedAnomalies(lang: AppLanguage = 'en'): CriticalAnomalyAlert[] {
  if (lang !== 'ar') return CRITICAL_ANOMALY_MILESTONES;
  return CRITICAL_ANOMALY_MILESTONES.map((m) => {
    const tr = CRITICAL_ANOMALY_MILESTONES_AR[m.id];
    return tr ? { ...m, ...tr } : m;
  });
}

// What this does: Checks the year and month the user picked on the timeline to see if a big climate milestone happened then.
// On the website: Triggers the small warning notification card in the corner if you hit a critical climate year.
// Used as: The real-time alert checker inside App.tsx whenever the timeline year changes.
export function detectCriticalAnomalyForTimeline(
  year: number,
  month: number = 7,
  lang: AppLanguage = 'en'
): CriticalAnomalyAlert | null {
  const isAr = lang === 'ar';
  // Find milestone matching this specific year
  const milestone = CRITICAL_ANOMALY_MILESTONES.find((m) => m.year === year);
  if (milestone) {
    if (isAr) {
      const tr = CRITICAL_ANOMALY_MILESTONES_AR[milestone.id];
      return tr ? { ...milestone, ...tr } : milestone;
    }
    return milestone;
  }

  // Also check if any NASA hotspot data in this year exhibits an extreme rate-of-change spike
  for (const region of NASA_CLIMATE_REGIONS) {
    const point = region.timeSeries.find((p) => p.year === year);
    if (!point) continue;

    // Detect extreme Arctic sea ice drops below 4.0 in AI years
    if (region.id === 'arctic-sea-ice' && point.value < 4.0 && year >= 2027) {
      const localizedRegion = isAr ? localizeHotspot(region, 'ar') : region;
      // Return a dynamically synthesized alert if none statically pinned
      return {
        id: `dynamic-arctic-${year}`,
        year,
        month,
        title: isAr
          ? `انخفاض حاد في جليد القطب الشمالي: ${point.value} مليون كم²`
          : `Arctic Sea Ice Low: ${point.value} M km²`,
        locationName: localizedRegion.name,
        domain: region.domain,
        severity: point.value < 3.4 ? 'tipping-point' : 'critical',
        metricName: localizedRegion.variableName,
        metricValue: `${point.value} ${localizedRegion.variableUnit}`,
        baselineComparison: isAr
          ? 'انخفاض عن 6.85 مليون كم² في عام 2000'
          : `Down from 6.85 M km² in 2000`,
        thresholdBreached: isAr
          ? 'تم اختراق العتبة الحرجة للحفاظ على الجليد البحري'
          : 'Critical sea ice preservation threshold breached',
        summary: isAr
          ? `تشير توقعات الذكاء الاصطناعي إلى تقلص الحد الأدنى للجليد البحري القطبي إلى ${point.value} مليون كم²، ما يسرّع تطرف طقس نصف الكرة الشمالي.`
          : `AI projection projects Arctic sea ice minimum contracting to ${point.value} M km², accelerating northern hemisphere weather extremes.`,
        physicalDriver: isAr
          ? 'يؤدي فقدان الجليد البحري إلى خفض انعكاسية القطب (الألبيدو)، ما يحبس حرارة جوية إضافية.'
          : 'Loss of sea ice reduces polar albedo, trapping additional atmospheric warmth.',
        lat: region.lat,
        lng: region.lng,
        regionId: region.id,
        isAiPrediction: true,
        categoryIcon: 'ice',
      };
    }
  }

  return null;
}
