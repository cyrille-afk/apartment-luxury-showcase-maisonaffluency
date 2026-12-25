import { BASE_URL } from "@/config/site";

// Preserve the existing business attributes; only the requested identity/location fields change.
const existingBusinessAttributes = {
  "logo": "https://res.cloudinary.com/dif1oamtj/image/upload/v1772085523/affluency-logo-icon_mpchum.jpg",
  "image": "https://res.cloudinary.com/dif1oamtj/image/upload/w_1200,h_630,c_fill,q_auto:best,f_jpg/v1772516480/WhatsApp_Image_2026-03-03_at_1.40.10_PM_cs23b7.jpg",
  "description": "Curated luxury collectible furniture, bespoke interiors, and contemporary design by world-renowned designers and ateliers in Singapore.",
  "email": "concierge@maisonaffluency.com",
  "geo": {
    "@type": "GeoCoordinates",
    "latitude": 1.3068,
    "longitude": 103.837
  },
  "openingHoursSpecification": {
    "@type": "OpeningHoursSpecification",
    "dayOfWeek": [
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday"
    ],
    "opens": "10:00",
    "closes": "19:00"
  },
  "priceRange": "$$$$",
  "currenciesAccepted": "SGD",
  "paymentAccepted": "Credit Card, Bank Transfer",
  "sameAs": [
    "https://www.instagram.com/maisonaffluency/"
  ]
};

export const localBusinessSeo = {
  ...existingBusinessAttributes,
  "@context": "https://schema.org",
  "@type": ["FurnitureStore", "ArtGallery"],
  "@id": `${BASE_URL}/#gallery-business`,
  name: "Maison Affluency",
  url: BASE_URL,
  telephone: "+65 9139 3850",
  address: { "@type": "PostalAddress", streetAddress: "1 Grange Garden", addressLocality: "Singapore",
    addressRegion: "District 10", postalCode: "249631", addressCountry: "SG" },
};

export const localBusinessScripts = [{ type: "application/ld+json", children: JSON.stringify(localBusinessSeo) }];
