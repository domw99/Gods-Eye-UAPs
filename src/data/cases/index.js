import historical from './historical.js';
import northAmerica from './north-america.js';
import northAmericaMore from './north-america-more.js';
import world from './world.js';
import worldMore from './world-more.js';
import moreCases from './more-cases.js';
import abroadCases from './abroad-cases.js';
import moreEncounters from './more-encounters.js';
import filesAndResolutions from './files-and-resolutions.js';
import unitedStatesMore from './united-states-more.js';
import europeMore from './europe-more.js';
import latinAmericaMore from './latin-america-more.js';
import worldMore2 from './world-more-2.js';
import moreCases2 from './more-cases-2.js';
import moreCases3 from './more-cases-3.js';
import moreCases4 from './more-cases-4.js';
import moreCases5 from './more-cases-5.js';
import moreCases6 from './more-cases-6.js';

export const CASES = [...historical, ...northAmerica, ...northAmericaMore, ...world, ...worldMore, ...moreCases, ...abroadCases, ...moreEncounters, ...filesAndResolutions, ...unitedStatesMore, ...europeMore, ...latinAmericaMore, ...worldMore2, ...moreCases2, ...moreCases3, ...moreCases4, ...moreCases5, ...moreCases6].sort(
  (a, b) => Date.parse(a.date) - Date.parse(b.date),
);
