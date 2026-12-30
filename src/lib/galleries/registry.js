/**
 * Every gallery, in the order the menus, /work, the 404 page and the sitemap
 * show them. This is the one place to add, unlist or remove one; see
 * PHOTO-WORKFLOW.md.
 *
 * label   menu and heading name        name    tab and link-preview title
 * layout  set by hand, on purpose: adding a photo must not change a page's look
 * listed  false keeps the page live but leaves it out of every menu and search
 * sessions  optional: splits the gallery into cards, one page each (sessions.js)
 *
 * Plain data with no imports, so Node scripts and client components can both
 * load it.
 */
export const galleries = [
  {
    slug: 'live-music',
    label: 'Live Music',
    name: 'Live Music',
    heading: 'Concert Photography',
    description: 'Concert and live music photography by Anthony Freay. Featuring artists like Tyler, the Creator, Daniel Caesar, and more.',
    intro: 'Live music and concert photography by Anthony Freay, shot at venues across New York City and beyond. This gallery features artists including Tyler, the Creator, Daniel Caesar, Jack Harlow, Nicki Minaj, and many more captured in their element on stage.',
    jsonLdName: 'Live Music Photography by Anthony Freay',
    layout: 'grid',
    captionOnHover: true,
    listed: true,
    cover: { image: '/live-music/A7400474-live-music.webp', alt: 'Live music and concert photography' },
    ogImage: '/covers/live-music_og.jpg',
  },
  {
    slug: 'engagement',
    label: 'Engagement',
    name: 'Engagement',
    heading: 'Engagement Photography',
    description: 'Engagement photography by Anthony Freay. Couples photographed in and around New York City.',
    intro: 'Engagement photography by Anthony Freay, a New York City-based photographer. These sessions follow couples through city streets, parks and favorite places, capturing relaxed, genuine moments as they celebrate getting engaged.',
    jsonLdName: 'Engagement Photography by Anthony Freay',
    layout: 'grid',
    captionOnHover: false,
    listed: true,
    cover: { image: '/engagement/A7400789-engagement.webp', alt: 'Engagement photography' },
    ogImage: '/covers/engagement_og.jpg',
    // Card order, newest first.
    sessions: [
      { slug: 'brendan-and-theresa', label: 'Brendan & Theresa', ogImage: '/covers/engagement-brendan-and-theresa_og.jpg' },
      { slug: 'alison-and-ned', label: 'Alison & Ned', ogImage: '/covers/engagement-alison-and-ned_og.jpg' },
      { slug: 'ike-and-morgan', label: 'Ike & Morgan', ogImage: '/covers/engagement-ike-and-morgan_og.jpg' },
      { slug: 'natalie-and-michael', label: 'Natalie & Michael', ogImage: '/covers/engagement-natalie-and-michael_og.jpg' },
    ],
  },
  {
    slug: 'events',
    label: 'Events',
    name: 'Events',
    heading: 'Event Photography',
    description: 'Photography from events by Anthony Freay — candid moments, celebrations, and live gatherings.',
    intro: 'Event photography by Anthony Freay, a New York City-based photographer specializing in candid moments at parties, birthdays, and gatherings. These images document real people and real emotions — unposed and full of life.',
    jsonLdName: 'Event Photography by Anthony Freay',
    layout: 'masonry',
    captionOnHover: false,
    listed: true,
    cover: { image: '/events/A7407745-events.webp', alt: 'Event and celebration photography' },
    ogImage: '/covers/events_og.jpg',
  },
  {
    slug: 'sports',
    label: 'Sports',
    name: 'Sports',
    heading: 'Sports Photography',
    description: 'Sports photography by Anthony Freay. Football, tennis and cycling, from the stands and the roadside.',
    intro: "Sports photography by Anthony Freay, a New York City-based photographer. This gallery spans La Liga football at Sevilla's Ramón Sánchez-Pizjuán and France internationals, tennis at the US Open, and road cycling — shot from the stands, the sideline and the roadside.",
    jsonLdName: 'Sports Photography by Anthony Freay',
    layout: 'masonry',
    captionOnHover: false,
    listed: true,
    cover: { image: '/sports/DSC02801-sports.webp', alt: 'Sports photography' },
    ogImage: '/covers/sports_og.jpg',
  },
  {
    slug: 'portraits',
    label: 'Portraits',
    name: 'Portraits',
    heading: 'Portrait Photography',
    description: 'Portraits by Anthony Freay. Capturing candid and lifestyle moments.',
    intro: 'Portrait and lifestyle photography by Anthony Freay, based in New York City. This gallery features candid and environmental portraits shot across NYC landmarks, studios, parks, and neighborhoods — capturing genuine moments and personality.',
    jsonLdName: 'Portrait Photography by Anthony Freay',
    layout: 'grid',
    captionOnHover: false,
    listed: true,
    cover: { image: '/covers/portraits_cover.jpg', alt: 'Portrait and lifestyle photography' },
    ogImage: '/covers/portraits_og.jpg',
  },
  {
    slug: 'cars',
    label: 'Cars',
    name: 'Cars',
    heading: 'Automotive Photography',
    description: 'Automotive photography by Anthony Freay. Classic cars, modern designs, and everything in between.',
    intro: 'Automotive photography by Anthony Freay, a NYC-based photographer with an eye for classic and modern vehicles. This gallery spans vintage American classics, European sports cars, and contemporary designs — shot in both color and black and white.',
    jsonLdName: 'Automotive Photography by Anthony Freay',
    layout: 'masonry',
    captionOnHover: false,
    listed: true,
    cover: { image: '/covers/cars_cover.jpg', alt: 'Automotive photography' },
    ogImage: '/covers/cars_og.jpg',
  },
  {
    slug: 'places',
    label: 'Places',
    name: 'Places',
    heading: 'Travel & Landscape Photography',
    description: 'Travel and street photography by Anthony Freay. Exploring cities, landscapes, and the moments in between.',
    intro: 'Travel and landscape photography by Anthony Freay, a New York City-based photographer. This gallery spans destinations from the Oregon Coast and San Francisco to the Galapagos Islands, Ecuador, and street scenes across NYC — landscapes and environments from around the world.',
    jsonLdName: 'Travel & Landscape Photography by Anthony Freay',
    layout: 'masonry',
    captionOnHover: false,
    listed: true,
    cover: { image: '/places/A7406615-places.webp', alt: 'Travel and landscape photography' },
    ogImage: '/covers/places_og.jpg',
  },
  {
    slug: 'bw',
    label: 'B & W',
    name: 'Black & White',
    heading: 'Black & White Photography',
    description: 'A collection of black and white photography by Anthony Freay. Rich, timeless, and classic shots.',
    intro: 'A collection of black and white photography by Anthony Freay, a NYC-based photographer. These timeless, high-contrast images capture concerts, street scenes, and candid moments across New York City and beyond.',
    jsonLdName: 'Black & White Photography by Anthony Freay',
    layout: 'grid',
    captionOnHover: false,
    listed: true,
    cover: { image: '/covers/bw_cover.jpg', alt: 'Black and white photography' },
    ogImage: '/covers/bw_og.jpg',
  },
];

export const listedGalleries = (list = galleries) => list.filter((gallery) => gallery.listed);

export const findGallery = (slug, list = galleries) => list.find((gallery) => gallery.slug === slug);
