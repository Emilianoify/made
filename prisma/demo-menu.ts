import sharp from "sharp";

/**
 * Demo menu used by `prisma/seed.ts` when SEED_DEMO_DATA=true.
 *
 * This is placeholder content for development and for showing the admin panel
 * before the client has loaded their real menu. It is deliberately gated so a
 * production seed never invents products the kitchen does not sell.
 *
 * Prices are round placeholder numbers, not a pricing recommendation.
 */

export interface DemoProduct {
  name: string;
  description: string;
  price: number;
  /** Percentage off, matching Product.discount. */
  discount?: number;
}

export interface DemoCategory {
  name: string;
  slug: string;
  order: number;
  /** Background colour for this category's generated placeholder images. */
  accent: string;
  products: DemoProduct[];
}

export const DEMO_MENU: DemoCategory[] = [
  {
    name: "Hamburguesas",
    slug: "hamburguesas",
    order: 0,
    accent: "#8c3a24",
    products: [
      {
        name: "Clásica",
        description:
          "Medallón de carne, queso cheddar, lechuga, tomate y salsa de la casa.",
        price: 12500,
      },
      {
        name: "Doble Cheddar",
        description:
          "Dos medallones, doble cheddar, panceta crocante y cebolla caramelizada.",
        price: 16800,
        discount: 10,
      },
      {
        name: "Veggie",
        description:
          "Medallón de garbanzos y remolacha, rúcula, tomate y alioli de hierbas.",
        price: 13200,
      },
    ],
  },
  {
    name: "Pizzas",
    slug: "pizzas",
    order: 1,
    accent: "#a8541f",
    products: [
      {
        name: "Muzzarella",
        description: "Salsa de tomate, muzzarella y aceitunas verdes.",
        price: 14000,
      },
      {
        name: "Napolitana",
        description: "Muzzarella, rodajas de tomate fresco, ajo y orégano.",
        price: 15500,
      },
      {
        name: "Fugazzeta rellena",
        description: "Rellena de muzzarella, con cebolla y orégano por encima.",
        price: 18900,
        discount: 15,
      },
    ],
  },
  {
    name: "Empanadas",
    slug: "empanadas",
    order: 2,
    accent: "#7a5a1e",
    products: [
      {
        name: "Carne cortada a cuchillo",
        description: "Carne, cebolla, huevo y aceituna. Por unidad.",
        price: 2400,
      },
      {
        name: "Jamón y queso",
        description: "Jamón cocido y muzzarella. Por unidad.",
        price: 2200,
      },
      {
        name: "Humita",
        description: "Choclo cremoso y cebolla de verdeo. Por unidad.",
        price: 2300,
      },
    ],
  },
  {
    name: "Bebidas",
    slug: "bebidas",
    order: 3,
    accent: "#1f5f6b",
    products: [
      {
        name: "Gaseosa línea Coca-Cola 500ml",
        description: "Coca-Cola, Sprite o Fanta.",
        price: 2800,
      },
      {
        name: "Agua mineral 500ml",
        description: "Con o sin gas.",
        price: 2200,
      },
      {
        name: "Cerveza artesanal pinta",
        description: "Golden, IPA o Roja. Consultá el barril del día.",
        price: 5600,
      },
    ],
  },
  {
    name: "Postres",
    slug: "postres",
    order: 4,
    accent: "#6b3054",
    products: [
      {
        name: "Flan casero con dulce de leche",
        description: "Con crema o dulce de leche, o ambos.",
        price: 5200,
      },
      {
        name: "Brownie con helado",
        description: "Brownie tibio de chocolate con una bocha de vainilla.",
        price: 6400,
      },
    ],
  },
];

/** XML-escape a label before it goes into the SVG placeholder. */
function escapeXml(value: string): string {
  return value.replace(/[<>&'"]/g, (char) => {
    switch (char) {
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case "&":
        return "&amp;";
      case "'":
        return "&apos;";
      default:
        return "&quot;";
    }
  });
}

/**
 * Renders a labelled placeholder image for a demo product.
 *
 * Generated rather than committed as binary files: the repository stays free of
 * stock photos nobody has licensed, and every demo image travels through the
 * exact same `uploadImage()` path a real admin upload uses, which means the
 * seed also proves that path works.
 */
export async function renderPlaceholder(
  label: string,
  accent: string
): Promise<Buffer> {
  const safeLabel = escapeXml(label);

  // Rough character-count wrap; product names are short enough that a real
  // text layout engine would be overkill here.
  const words = safeLabel.split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length > 18 && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);

  const startY = 400 - (lines.length - 1) * 36;
  const tspans = lines
    .map(
      (line, index) =>
        `<tspan x="600" y="${startY + index * 72}">${line}</tspan>`
    )
    .join("");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800">
  <rect width="1200" height="800" fill="${accent}"/>
  <rect width="1200" height="800" fill="url(#shade)"/>
  <defs>
    <linearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#000000" stop-opacity="0"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0.35"/>
    </linearGradient>
  </defs>
  <text
    font-family="Helvetica, Arial, sans-serif"
    font-size="64"
    font-weight="bold"
    fill="#ffffff"
    text-anchor="middle"
  >${tspans}</text>
</svg>`;

  return sharp(Buffer.from(svg)).png().toBuffer();
}
