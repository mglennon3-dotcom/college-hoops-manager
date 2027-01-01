/**
 * Word lists for invented schools, conferences and players.
 * tests/league.test.ts checks generated school names against a list of real ones.
 */
export const PLACE_STARTS = [
  'Alder', 'Amber', 'Barrow', 'Bexley', 'Birch', 'Bracken', 'Bram', 'Briar', 'Cald', 'Cinder',
  'Copper', 'Corbel', 'Crane', 'Dun', 'Dray', 'Elk', 'Ember', 'Fallow', 'Fen', 'Flint',
  'Garnet', 'Glen', 'Gran', 'Haw', 'Hazel', 'Heron', 'Hollis', 'Iron', 'Juniper', 'Kestrel',
  'Lark', 'Lin', 'Lock', 'Maple', 'Marl', 'Mere', 'Moss', 'Nettle', 'Oak', 'Ox',
  'Pell', 'Pine', 'Quill', 'Raven', 'Red', 'Rook', 'Sable', 'Sedge', 'Silver', 'Stone',
  'Tarn', 'Teal', 'Thorn', 'Umber', 'Vale', 'Wether', 'Whit', 'Wick', 'Wren', 'Yarrow',
] as const;

export const PLACE_ENDS = [
  'bury', 'bridge', 'brook', 'burn', 'by', 'cliff', 'combe', 'cross', 'dale', 'fell',
  'ferry', 'ford', 'gate', 'grove', 'ham', 'haven', 'hollow', 'hurst', 'mere', 'moor',
  'mouth', 'point', 'port', 'reach', 'ridge', 'shaw', 'stead', 'ton', 'wick', 'worth',
] as const;

/** %s is the place. Larger weights are more common. */
export const SCHOOL_FORMS: readonly (readonly [form: string, weight: number])[] = [
  ['%s', 58], ['%s State', 22], ['%s Tech', 6], ['North %s', 3], ['South %s', 3],
  ['East %s', 2], ['West %s', 2], ['%s A&T', 2], ['%s Christian', 2],
];

export const NICKNAMES = [
  'Anvils', 'Arrowheads', 'Avalanche', 'Badlanders', 'Barnstormers', 'Beacons', 'Bellringers',
  'Black Flies', 'Blacksmiths', 'Breakers', 'Bullfrogs', 'Canaries', 'Caribou', 'Cicadas',
  'Clippers', 'Comets', 'Coopers', 'Copperheads', 'Cormorants', 'Cutters', 'Drovers',
  'Drumlins', 'Ferrymen', 'Firebrands', 'Foxhounds', 'Freighters', 'Gales', 'Gliders',
  'Granite', 'Harriers', 'Haymakers', 'Herons', 'Ice Hawks', 'Ironclads', 'Jackrabbits',
  'Kestrels', 'Kingfishers', 'Lamplighters', 'Lightkeepers', 'Lynx', 'Mallards', 'Marlins',
  'Millers', 'Moose', 'Night Owls', 'Nor’easters', 'Otters', 'Pathfinders', 'Peregrines',
  'Pikes', 'Plowmen', 'Porcupines', 'Prospectors', 'Quarrymen', 'Railsplitters', 'Ravens',
  'River Kings', 'Salamanders', 'Sawyers', 'Sidewinders', 'Skippers', 'Snow Geese', 'Stags',
  'Steelheads', 'Stonecutters', 'Storks', 'Sturgeons', 'Surveyors', 'Swifts', 'Tailwinds',
  'Thunderheads', 'Timber', 'Trailblazers', 'Trappers', 'Vipers', 'Voyagers', 'Weavers',
  'Whalers', 'Wolverhounds', 'Woodcocks', 'Yellowjackets',
] as const;

export const COLORS = [
  '#9b1c31', '#b3401f', '#8a5a00', '#4c6b1f', '#14693f', '#0b6a6f', '#1b5a91', '#2b3f8f',
  '#563a96', '#7d2f7d', '#a02a63', '#5b4636', '#3d4a57', '#7a1f1f', '#0f4d3a', '#1f3a5f',
] as const;

export const FIRST_NAMES = [
  'Aaron', 'Abdou', 'Adrian', 'Aidan', 'Alonzo', 'Amari', 'Andre', 'Anton', 'Arlo', 'Asher',
  'Austin', 'Ben', 'Boubacar', 'Brady', 'Brandon', 'Bryce', 'Caleb', 'Cam', 'Carter', 'Cedric',
  'Chase', 'Christian', 'Cole', 'Connor', 'Cyrus', 'Damian', 'Dante', 'Darius', 'Davion',
  'DeAndre', 'Demetrius', 'Derek', 'Deshawn', 'Devin', 'Dominic', 'Donovan', 'Drew', 'Eli',
  'Elijah', 'Emeka', 'Ethan', 'Evan', 'Ezra', 'Felix', 'Finn', 'Gabe', 'Garrett', 'Gavin',
  'Goran', 'Grant', 'Hakeem', 'Hayden', 'Henry', 'Hugo', 'Ian', 'Isaac', 'Isaiah', 'Ivan',
  'Jaden', 'Jalen', 'Jamal', 'Jared', 'Jaxon', 'Jaylen', 'Jeremiah', 'Jonah', 'Jordan',
  'Josiah', 'Julian', 'Justin', 'Kamari', 'Keegan', 'Kendrick', 'Kevin', 'Khalil', 'Kobe',
  'Kofi', 'Kyle', 'Lamar', 'Landon', 'Leo', 'Liam', 'Logan', 'Lucas', 'Luka', 'Malachi',
  'Malik', 'Marcus', 'Marquis', 'Mason', 'Mateo', 'Max', 'Micah', 'Miles', 'Moussa', 'Nate',
  'Nico', 'Noah', 'Oliver', 'Omar', 'Oscar', 'Owen', 'Parker', 'Pierce', 'Quentin', 'Quincy',
  'Rashad', 'Reggie', 'Reid', 'Rodney', 'Roman', 'Ryan', 'Sam', 'Sean', 'Sekou', 'Silas',
  'Simon', 'Spencer', 'Tariq', 'Terrence', 'Theo', 'Tobias', 'Trent', 'Trevon', 'Tristan',
  'Tyler', 'Tyrese', 'Victor', 'Vince', 'Walker', 'Will', 'Xavier', 'Yusuf', 'Zach', 'Zion',
] as const;

export const LAST_NAMES = [
  'Abernathy', 'Adeyemi', 'Akers', 'Alston', 'Amadi', 'Ashby', 'Atwater', 'Bailey', 'Banks',
  'Barksdale', 'Bates', 'Beckett', 'Bello', 'Benson', 'Blackwell', 'Boone', 'Bowers', 'Brandt',
  'Briggs', 'Brockman', 'Burrell', 'Calloway', 'Camara', 'Carver', 'Chambers', 'Childs',
  'Cisse', 'Clay', 'Coleman', 'Conway', 'Cooper', 'Cortez', 'Cross', 'Dalton', 'Dawkins',
  'Delgado', 'Diallo', 'Diop', 'Dixon', 'Dorsey', 'Draper', 'Drummond', 'Easley', 'Eaton',
  'Ellison', 'Embry', 'Eze', 'Farrow', 'Faulkner', 'Fields', 'Fisher', 'Flowers', 'Fofana',
  'Foster', 'Frazier', 'Gaines', 'Garner', 'Gentry', 'Gibbs', 'Goode', 'Graves', 'Greer',
  'Hadley', 'Hairston', 'Hammond', 'Hargrove', 'Hatcher', 'Hayes', 'Henson', 'Hodge',
  'Holloway', 'Hoover', 'Hubbard', 'Ingram', 'Iverson', 'Jankovic', 'Jarrett', 'Jefferies',
  'Jennings', 'Keita', 'Kemp', 'Kendall', 'Kilgore', 'Kincaid', 'Kirkland', 'Kovac', 'Lacey',
  'Lambert', 'Langston', 'Lattimore', 'Ledbetter', 'Lockett', 'Lowe', 'Maddox', 'Mahoney',
  'Mann', 'Marsh', 'Mayfield', 'McBride', 'McClain', 'McCoy', 'McKinney', 'Mercer', 'Merritt',
  'Milton', 'Montgomery', 'Moody', 'Morrow', 'Moseley', 'Ndiaye', 'Nwosu', 'Oduya', 'Okafor',
  'Osborne', 'Overton', 'Pace', 'Parrish', 'Patton', 'Peebles', 'Petrovic', 'Pickett',
  'Pittman', 'Porter', 'Prater', 'Pruitt', 'Quarles', 'Ramsey', 'Randle', 'Reeves', 'Rhodes',
  'Rivers', 'Roach', 'Rollins', 'Roper', 'Rowe', 'Rucker', 'Sanogo', 'Sargent', 'Sawyer',
  'Sellers', 'Sheppard', 'Simic', 'Singleton', 'Slater', 'Spears', 'Stanton', 'Starks',
  'Stokes', 'Sutton', 'Tate', 'Teague', 'Thornton', 'Tillman', 'Toure', 'Townsend', 'Traore',
  'Tucker', 'Turay', 'Underwood', 'Vance', 'Vaughn', 'Vukovic', 'Wade', 'Walton', 'Ware',
  'Weathers', 'Webb', 'Whitaker', 'Whitfield', 'Wiggins', 'Wilder', 'Winslow', 'Womack',
  'Woodard', 'Wynn', 'Yates', 'Yeboah', 'York', 'Zeigler',
] as const;
