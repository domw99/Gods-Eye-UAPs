import { link } from './helpers.js';

/**
 * The tenth research pass, made in December 2026. PURSUE's eighth release
 * (November 20, 2026) brought out the full Lockheed file on the object that
 * Kelly Johnson and a Lockheed test crew watched in December 1953, read here
 * from the scans. The drone alert at RAF Lakenheath on November 13, 2026 is
 * the newest case: officials said "suspected" drones, a private pilot says it
 * was his formation of three light aircraft, and nothing was recovered.
 * Times are local.
 */
const BV = 'https://documents3.theblackvault.com/documents/UFOFiles/pdf/';

export default [
  {
    id: 'kelly-johnson-1953',
    title: 'Kelly Johnson and the Lockheed test crew — the dark wing off Point Mugu',
    date: '1953-12-16T17:00:00-08:00',
    place: 'Seen from Kelly Johnson’s ranch about three miles west of Agoura, California, and from a Lockheed WV-2 off the coast; the object was judged to be roughly over Point Mugu',
    country: 'United States',
    cc: 'US',
    lat: 34.16,
    lon: -118.79,
    precision: 'area',
    category: 'aviation',
    evidence: ['pilot-witness', 'multiple-witnesses', 'official-document'],
    status: 'disputed',
    explanation:
      'Project Blue Book’s record card closes it as “Other: Cloud — Lenticular Cloud”. The witnesses rejected a cloud: it kept a sharp outline, did not change shape, and left in a long shallow climb into the west against the onshore wind, and the aerodynamicist aboard the aircraft argued that the different positions of the two groups ruled out a cloud. Martin Shough’s 2014 study for Project 1947 found the ground and air sightings consistent in position and argued against a cloud, an aircraft or one mirage seen from both places, but nothing was photographed and no distance was measured.',
    shape: 'A black, sharp-edged ellipse seven to ten times as long as it was thick; to the crew a very large flying wing or a crescent',
    witnesses: 'Clarence L. “Kelly” Johnson, Lockheed’s chief engineer, and his wife; test pilot Roy Wimmer, chief flight test engineer Rudy Thoren, flight test engineer Joe Ware and chief aerodynamicist Phil Colman aboard the WV-2',
    duration: 'Stationary for at least three minutes from the ground and five to ten minutes from the air; gone within about a minute and a half once it moved',
    summary:
      'At about 5 p.m. on December 16, 1953, just after sunset, Kelly Johnson, Lockheed’s chief engineer, who had led the design of the P-38 and would go on to the U-2, was looking west from his ranch house near Agoura when he noticed a black object hanging motionless against the red sky above the mountains. Thinking it a lenticular cloud, he watched it for three minutes without its outline changing, then took eight-power binoculars outside; by then it was moving fast on a heading of 240 to 260 degrees and was gone in about 90 seconds in a long, shallow climb. At the same time a Lockheed WV-2 Super Constellation on a test flight from Burbank was climbing through 16,000 to 18,000 feet off the coast. Its crew saw what looked like a very large flying wing at their own height in the west, silhouetted against the sunset, and turned toward it for about five minutes without closing the distance; then it shrank to a speck and disappeared due west. The next morning Rudy Thoren began telling Johnson about it, and Johnson, cutting him off, described the time and place himself. Lockheed sent the five statements to the Air Technical Intelligence Center on January 20, 1954, noting that they had not been released to the press. The Department of War published the file in PURSUE’s eighth release on November 20, 2026.',
    timeline: [
      { t: '16:29', text: 'The WV-2 takes off from Burbank on a test flight (Thoren’s statement).' },
      { t: '~16:45', text: 'Sunset; Johnson and his wife arrive at the ranch.' },
      { t: '~17:00', text: 'Johnson sees the black shape stationary in the west; the crew sees it between 16,000 and 18,000 ft.' },
      { t: '17:00–17:05', text: 'It moves off west in a long shallow climb and disappears; the crew loses it within about a minute.' },
      { t: '17:10', text: 'The aircraft levels off at 20,000 ft, by the flight record.' },
      { t: 'Dec 17', text: 'Thoren reports the sighting to Johnson, who describes it first.' },
      { t: 'Dec 18', text: 'Johnson writes his statement to the “Air Force Investigating Group on Flying Saucers”.' },
      { t: 'Jan 20, 1954', text: 'Lockheed sends the five statements to the Air Technical Intelligence Center.' },
      { t: 'Later', text: 'The Blue Book record card: “Lenticular Cloud”.' },
      { t: 'Nov 20, 2026', text: 'The file is released as DOW-UAP-D206.' },
    ],
    tracks: [],
    observers: [
      { label: 'Johnson’s ranch (approx.)', lat: 34.16, lon: -118.79 },
      { label: 'Point Mugu', lat: 34.12, lon: -119.12 },
    ],
    bluebook: ['1953-12-6779005-Agoura-Calif'],
    media: [],
    sources: [
      link('DOW-UAP-D206, the Lockheed statements and record card, 1953–54 (copy at The Black Vault)', `${BV}DOW-UAP-D206_Unresolved_UAP_Report_California-1953.pdf`, 'primary'),
      link('Project Blue Book file — Agoura, California, 16 December 1953 (Internet Archive)', 'https://archive.org/details/1953-12-6779005-Agoura-Calif', 'primary'),
      link('Martin Shough — A study of the Lockheed sightings (Project 1947, 2014)', 'https://www.project1947.com/fig/lockufo53.htm', 'analysis'),
      link('EarthSky — Pentagon UAP files part 8 (Nov 22, 2026)', 'https://earthsky.org/human-world/pentagon-uap-files-part-8-radar-track-analysis/'),
    ],
  },
  {
    id: 'lakenheath-drones-2026',
    title: 'The Lakenheath drone alert — or three light aircraft',
    date: '2026-11-13T17:30:00+00:00',
    timeApprox: true,
    place: 'RAF Lakenheath, Suffolk, England',
    country: 'United Kingdom',
    cc: 'GB',
    lat: 52.409,
    lon: 0.561,
    precision: 'area',
    category: 'military-encounter',
    evidence: ['military-witness', 'video'],
    status: 'disputed',
    explanation:
      'Officially it was “suspected unauthorized drone activity”, and the Ministry of Defence said the situation was quickly resolved. A private pilot, Sam Rutherford, told the BBC that the alert was caused by his formation of three Cirrus SR20 light aircraft crossing Norfolk and Suffolk on the way to Belgium, of which only one had its transponder on. The timing, place and number matched, and the BBC confirmed where a video of three lights in a triangle was filmed, at Gayton in west Norfolk, though not when. Neither government has confirmed or rejected his account. The Financial Times later reported, citing unnamed officials, that counter-drone systems drove off about six drones and that Iran was suspected; no drone was recovered and no official on the record confirmed that drones were detected.',
    shape: 'Lights in the sky; in the video, three flashing lights in a triangle moving south',
    witnesses: 'U.S. Air Force security forces at the base',
    duration: 'The alert lasted the evening; the Ministry of Defence called it resolved by about 22:30',
    summary:
      'At about 5:30 p.m. on Friday, November 13, 2026, a siren sounded at RAF Lakenheath, the U.S. Air Force’s F-35 and F-15E base in Suffolk, and personnel were told to shelter in place. The Air Force said its security forces had responded to “suspected unauthorized drone activity over RAF Lakenheath” and that “no personnel, aircraft or infrastructure were affected”; there were unconfirmed reports that Lakenheath, Mildenhall and Feltwell had gone to their highest protection level. The bases were already on alert after Iranian threats against U.S. bases in Britain, and tankers had been moved away from Mildenhall days before. Within a week a former Army pilot said it had been him: he was flying one of three Cirrus SR20s in close formation from Scotland to Belgium, and, he says, the same aircraft were taken for drones two days later over Chișinău, where Moldova’s civil aviation authority identified three Cirrus SR20s. Two weeks after the alert the Financial Times reported, from unnamed sources, that about six drones had been driven off by counter-drone systems. It is the base that saw drones over several nights in November 2024.',
    timeline: [
      { t: 'Nov 9', text: 'KC-135 tankers are dispersed from RAF Mildenhall.' },
      { t: '~17:30', text: 'The siren sounds at Lakenheath; personnel shelter in place.' },
      { t: 'Evening', text: 'The Air Force confirms a response to suspected drone activity.' },
      { t: '~22:30', text: 'The Ministry of Defence says the situation is resolved.' },
      { t: 'Nov 15', text: 'Three Cirrus SR20s are reported as drones over Chișinău; Moldova identifies the aircraft.' },
      { t: 'Nov 19', text: 'Sam Rutherford tells the BBC that his formation caused the alert.' },
      { t: 'Nov 27', text: 'The Financial Times reports that about six drones were driven off; Iran is suspected.' },
    ],
    tracks: [],
    observers: [
      { label: 'RAF Lakenheath', lat: 52.409, lon: 0.561 },
      { label: 'Gayton, Norfolk (video)', lat: 52.747, lon: 0.556 },
    ],
    media: [],
    sources: [
      link('The Aviationist — RAF Lakenheath sounds alarm after suspected unauthorized drone activity (Nov 13, 2026)', 'https://theaviationist.com/2026/11/13/raf-lakenheath-sounds-alarm-drone-activity/'),
      link('Dronewatch Europe — Lakenheath “drone scare” involved three light aircraft, says pilot (Nov 19, 2026)', 'https://www.dronewatch.eu/lakenheath-drone-scare-was-caused-by-three-light-aircraft-not-drones/', 'analysis'),
      link('East Anglian Daily Times — Pilot says he sent RAF Lakenheath into lockdown', 'https://www.eadt.co.uk/news/26744213.pilot-says-sent-raf-lakenheath-suffolk-lockdown/'),
      link('Task & Purpose — US forces repelled drones at RAF Lakenheath (Nov 29, 2026)', 'https://taskandpurpose.com/news/air-force-repel-drones-raf-lakenheath/'),
      link('The Aviationist — U.S. forces “repelled” drones at RAF Lakenheath while personnel sheltered (Nov 28, 2026)', 'https://theaviationist.com/2026/11/28/raf-lakenheath-drones-repelled/', 'analysis'),
    ],
  },
];
