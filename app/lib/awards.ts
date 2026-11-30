import type { Award } from './movies'

// Academy Award winners of ten categories, ceremonies 2007 to 2026.
// Taken from Wikipedia's page for each ceremony (79th to 98th). TMDB has no awards data, so
// this list has to be updated by hand after each new ceremony.

const LABELS = {
  P: 'Best Picture',
  D: 'Best Director',
  A: 'Best Actor',
  AS: 'Best Actress',
  SA: 'Best Supporting Actor',
  SS: 'Best Supporting Actress',
  OS: 'Best Original Screenplay',
  AD: 'Best Adapted Screenplay',
  SG: 'Best Original Song',
  AN: 'Best Animated Feature',
}

// one line per film and ceremony: ceremony | release year | title | CODE=winner; CODE=winner
const DATA = `
2007|2006|The Departed|P=Graham King; D=Martin Scorsese; AD=William Monahan
2007|2006|The Last King of Scotland|A=Forest Whitaker
2007|2006|The Queen|AS=Helen Mirren
2007|2006|Little Miss Sunshine|SA=Alan Arkin; OS=Michael Arndt
2007|2006|Dreamgirls|SS=Jennifer Hudson
2007|2006|An Inconvenient Truth|SG="I Need to Wake Up" by Melissa Etheridge
2007|2006|Happy Feet|AN=George Miller
2008|2007|No Country for Old Men|P=Scott Rudin, Ethan Coen, Joel Coen; D=Joel Coen and Ethan Coen; SA=Javier Bardem; AD=Joel Coen and Ethan Coen
2008|2007|There Will Be Blood|A=Daniel Day-Lewis
2008|2007|La Vie en Rose|AS=Marion Cotillard
2008|2007|Michael Clayton|SS=Tilda Swinton
2008|2007|Juno|OS=Diablo Cody
2008|2007|Once|SG="Falling Slowly" by Glen Hansard and Markéta Irglová
2008|2007|Ratatouille|AN=Brad Bird
2009|2008|Slumdog Millionaire|P=Christian Colson; D=Danny Boyle; AD=Simon Beaufoy; SG="Jai Ho" by A. R. Rahman and Gulzar
2009|2008|Milk|A=Sean Penn; OS=Dustin Lance Black
2009|2008|The Reader|AS=Kate Winslet
2009|2008|The Dark Knight|SA=Heath Ledger
2009|2008|Vicky Cristina Barcelona|SS=Penélope Cruz
2009|2008|WALL·E|AN=Andrew Stanton
2010|2009|The Hurt Locker|P=Kathryn Bigelow, Mark Boal, Nicolas Chartier, Greg Shapiro; D=Kathryn Bigelow; OS=Mark Boal
2010|2009|Crazy Heart|A=Jeff Bridges; SG="The Weary Kind" by Ryan Bingham and T Bone Burnett
2010|2009|The Blind Side|AS=Sandra Bullock
2010|2009|Inglourious Basterds|SA=Christoph Waltz
2010|2009|Precious|SS=Mo'Nique; AD=Geoffrey Fletcher
2010|2009|Up|AN=Pete Docter
2011|2010|The King's Speech|P=Iain Canning, Emile Sherman, Gareth Unwin; D=Tom Hooper; A=Colin Firth; OS=David Seidler
2011|2010|Black Swan|AS=Natalie Portman
2011|2010|The Fighter|SA=Christian Bale; SS=Melissa Leo
2011|2010|The Social Network|AD=Aaron Sorkin
2011|2010|Toy Story 3|SG="We Belong Together" by Randy Newman; AN=Lee Unkrich
2012|2011|The Artist|P=Thomas Langmann; D=Michel Hazanavicius; A=Jean Dujardin
2012|2011|The Iron Lady|AS=Meryl Streep
2012|2011|Beginners|SA=Christopher Plummer
2012|2011|The Help|SS=Octavia Spencer
2012|2011|Midnight in Paris|OS=Woody Allen
2012|2011|The Descendants|AD=Alexander Payne, Nat Faxon, Jim Rash
2012|2011|The Muppets|SG="Man or Muppet" by Bret McKenzie
2012|2011|Rango|AN=Gore Verbinski
2013|2012|Argo|P=Grant Heslov, Ben Affleck, George Clooney; AD=Chris Terrio
2013|2012|Life of Pi|D=Ang Lee
2013|2012|Lincoln|A=Daniel Day-Lewis
2013|2012|Silver Linings Playbook|AS=Jennifer Lawrence
2013|2012|Django Unchained|SA=Christoph Waltz; OS=Quentin Tarantino
2013|2012|Les Misérables|SS=Anne Hathaway
2013|2012|Skyfall|SG="Skyfall" by Adele Adkins and Paul Epworth
2013|2012|Brave|AN=Mark Andrews and Brenda Chapman
2014|2013|12 Years a Slave|P=Brad Pitt, Dede Gardner, Jeremy Kleiner, Steve McQueen, Anthony Katagas; SS=Lupita Nyong'o; AD=John Ridley
2014|2013|Gravity|D=Alfonso Cuarón
2014|2013|Dallas Buyers Club|A=Matthew McConaughey; SA=Jared Leto
2014|2013|Blue Jasmine|AS=Cate Blanchett
2014|2013|Her|OS=Spike Jonze
2014|2013|Frozen|SG="Let It Go" by Kristen Anderson-Lopez and Robert Lopez; AN=Chris Buck, Jennifer Lee, Peter Del Vecho
2015|2014|Birdman or (The Unexpected Virtue of Ignorance)|P=Alejandro G. Iñárritu, John Lesher, James W. Skotchdopole; D=Alejandro G. Iñárritu; OS=Alejandro G. Iñárritu, Nicolás Giacobone, Alexander Dinelaris Jr., Armando Bo
2015|2014|The Theory of Everything|A=Eddie Redmayne
2015|2014|Still Alice|AS=Julianne Moore
2015|2014|Whiplash|SA=J. K. Simmons
2015|2014|Boyhood|SS=Patricia Arquette
2015|2014|The Imitation Game|AD=Graham Moore
2015|2014|Selma|SG="Glory" by John Legend and Common
2015|2014|Big Hero 6|AN=Don Hall, Chris Williams, Roy Conli
2016|2015|Spotlight|P=Michael Sugar, Steve Golin, Nicole Rocklin, Blye Pagon Faust; OS=Tom McCarthy, Josh Singer
2016|2015|The Revenant|D=Alejandro G. Iñárritu; A=Leonardo DiCaprio
2016|2015|Room|AS=Brie Larson
2016|2015|Bridge of Spies|SA=Mark Rylance
2016|2015|The Danish Girl|SS=Alicia Vikander
2016|2015|The Big Short|AD=Adam McKay, Charles Randolph
2016|2015|Spectre|SG="Writing's on the Wall" by Jimmy Napes and Sam Smith
2016|2015|Inside Out|AN=Pete Docter, Jonas Rivera
2017|2016|Moonlight|P=Adele Romanski, Dede Gardner, Jeremy Kleiner; SA=Mahershala Ali; AD=Barry Jenkins, Tarell Alvin McCraney
2017|2016|La La Land|D=Damien Chazelle; AS=Emma Stone; SG="City of Stars" by Justin Hurwitz, Benj Pasek, Justin Paul
2017|2016|Manchester by the Sea|A=Casey Affleck; OS=Kenneth Lonergan
2017|2016|Fences|SS=Viola Davis
2017|2016|Zootopia|AN=Byron Howard, Rich Moore, Clark Spencer
2018|2017|The Shape of Water|P=Guillermo del Toro, J. Miles Dale; D=Guillermo del Toro
2018|2017|Darkest Hour|A=Gary Oldman
2018|2017|Three Billboards Outside Ebbing, Missouri|AS=Frances McDormand; SA=Sam Rockwell
2018|2017|I, Tonya|SS=Allison Janney
2018|2017|Get Out|OS=Jordan Peele
2018|2017|Call Me by Your Name|AD=James Ivory
2018|2017|Coco|SG="Remember Me" by Kristen Anderson-Lopez and Robert Lopez; AN=Lee Unkrich, Darla K. Anderson
2019|2018|Green Book|P=Jim Burke, Charles B. Wessler, Brian Currie, Peter Farrelly, Nick Vallelonga; SA=Mahershala Ali; OS=Nick Vallelonga, Brian Currie, Peter Farrelly
2019|2018|Roma|D=Alfonso Cuarón
2019|2018|Bohemian Rhapsody|A=Rami Malek
2019|2018|The Favourite|AS=Olivia Colman
2019|2018|If Beale Street Could Talk|SS=Regina King
2019|2018|BlacKkKlansman|AD=Spike Lee, Charlie Wachtel, David Rabinowitz, Kevin Willmott
2019|2018|A Star Is Born|SG="Shallow" by Lady Gaga, Mark Ronson, Anthony Rossomando, Andrew Wyatt
2019|2018|Spider-Man: Into the Spider-Verse|AN=Bob Persichetti, Peter Ramsey, Rodney Rothman, Phil Lord, Christopher Miller
2020|2019|Parasite|P=Kwak Sin Ae, Bong Joon Ho; D=Bong Joon Ho; OS=Bong Joon Ho, Han Jin Won
2020|2019|Joker|A=Joaquin Phoenix
2020|2019|Judy|AS=Renée Zellweger
2020|2019|Once Upon a Time in Hollywood|SA=Brad Pitt
2020|2019|Marriage Story|SS=Laura Dern
2020|2019|Jojo Rabbit|AD=Taika Waititi
2020|2019|Rocketman|SG="(I'm Gonna) Love Me Again" by Elton John and Bernie Taupin
2020|2019|Toy Story 4|AN=Josh Cooley, Mark Nielsen, Jonas Rivera
2021|2020|Nomadland|P=Frances McDormand, Peter Spears, Mollye Asher, Dan Janvey, Chloé Zhao; D=Chloé Zhao; AS=Frances McDormand
2021|2020|The Father|A=Anthony Hopkins; AD=Christopher Hampton, Florian Zeller
2021|2021|Judas and the Black Messiah|SA=Daniel Kaluuya; SG="Fight for You" by H.E.R., Dernst Emile II, Tiara Thomas
2021|2020|Minari|SS=Yuh-jung Youn
2021|2020|Promising Young Woman|OS=Emerald Fennell
2021|2020|Soul|AN=Pete Docter, Dana Murray
2022|2021|CODA|P=Philippe Rousselet, Fabrice Gianfermi, Patrick Wachsberger; SA=Troy Kotsur; AD=Sian Heder
2022|2021|The Power of the Dog|D=Jane Campion
2022|2021|King Richard|A=Will Smith
2022|2021|The Eyes of Tammy Faye|AS=Jessica Chastain
2022|2021|West Side Story|SS=Ariana DeBose
2022|2021|Belfast|OS=Kenneth Branagh
2022|2021|No Time to Die|SG="No Time to Die" by Billie Eilish and Finneas O'Connell
2022|2021|Encanto|AN=Jared Bush, Byron Howard, Yvett Merino, Clark Spencer
2023|2022|Everything Everywhere All at Once|P=Daniel Kwan, Daniel Scheinert, Jonathan Wang; D=Daniel Kwan and Daniel Scheinert; AS=Michelle Yeoh; SA=Ke Huy Quan; SS=Jamie Lee Curtis; OS=Daniel Kwan and Daniel Scheinert
2023|2022|The Whale|A=Brendan Fraser
2023|2022|Women Talking|AD=Sarah Polley
2023|2022|RRR|SG="Naatu Naatu" by M. M. Keeravani and Chandrabose
2023|2022|Guillermo del Toro's Pinocchio|AN=Guillermo del Toro, Mark Gustafson, Gary Ungar, Alex Bulkley
2024|2023|Oppenheimer|P=Emma Thomas, Charles Roven, Christopher Nolan; D=Christopher Nolan; A=Cillian Murphy; SA=Robert Downey Jr.
2024|2023|Poor Things|AS=Emma Stone
2024|2023|The Holdovers|SS=Da'Vine Joy Randolph
2024|2023|Anatomy of a Fall|OS=Justine Triet, Arthur Harari
2024|2023|American Fiction|AD=Cord Jefferson
2024|2023|Barbie|SG="What Was I Made For?" by Billie Eilish and Finneas O'Connell
2024|2023|The Boy and the Heron|AN=Hayao Miyazaki, Toshio Suzuki
2025|2024|Anora|P=Alex Coco, Samantha Quan, Sean Baker; D=Sean Baker; AS=Mikey Madison; OS=Sean Baker
2025|2024|The Brutalist|A=Adrien Brody
2025|2024|A Real Pain|SA=Kieran Culkin
2025|2024|Emilia Pérez|SS=Zoe Saldaña; SG="El Mal" by Clément Ducol, Camille, Jacques Audiard
2025|2024|Conclave|AD=Peter Straughan
2025|2024|Flow|AN=Gints Zilbalodis, Matīss Kaža, Ron Dyens, Gregory Zalcman
2026|2025|One Battle After Another|P=Adam Somner, Sara Murphy, Paul Thomas Anderson; D=Paul Thomas Anderson; SA=Sean Penn; AD=Paul Thomas Anderson
2026|2025|Sinners|A=Michael B. Jordan; OS=Ryan Coogler
2026|2025|Hamnet|AS=Jessie Buckley
2026|2025|Weapons|SS=Amy Madigan
2026|2025|KPop Demon Hunters|SG="Golden" by Ejae, Mark Sonnenblick, Joong Gyu Kwak, Yu Han Lee, Hee Dong Nam, Jeong Hoon Seo, Teddy Park; AN=Maggie Kang, Chris Appelhans, Michelle L.M. Wong
`

export type AwardedFilm = { title: string; releaseYear: number; ceremony: number; awards: Award[] }

// newest ceremony first, and within it in the order listed above
export const awardedFilms: AwardedFilm[] = DATA.trim().split('\n').map((line) => {
  const [ceremony, releaseYear, title, awards] = line.split('|')
  return {
    title,
    releaseYear: Number(releaseYear),
    ceremony: Number(ceremony),
    awards: awards.split('; ').map((entry) => {
      const [code, winner] = entry.split('=')
      return { label: LABELS[code as keyof typeof LABELS], winner, year: Number(ceremony) }
    }),
  }
}).sort((a, b) => b.ceremony - a.ceremony)

export const latestBestPicture = awardedFilms.find((film) => film.awards.some((a) => a.label === LABELS.P))!
