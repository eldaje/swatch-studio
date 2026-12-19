import { card, type Design } from "../core/model";
import { detect } from "../core/intake";
import letter from "../../public/samples/letterhead.svg?raw";
import { render } from "../core/art";
const samples: [
  Design["type"],
  string,
  string,
  string,
  number,
  number,
  string,
  string,
][] = [
  [
    "Sign",
    "PINE & CO.",
    "OPEN DAILY",
    "9 AM   /   6 PM",
    760,
    310,
    "#1A3628",
    "#E6DEC3",
  ],
  [
    "Social post",
    "LATE LIGHT",
    "Studio Sessions",
    "FRIDAY   •   7 PM",
    600,
    600,
    "#4A1C24",
    "#F3E6E3",
  ],
  [
    "Flyer",
    "FIELD NOTES",
    "Spring Market",
    "APRIL 12   /   MAIN STREET",
    540,
    780,
    "#E1D7C6",
    "#111A2C",
  ],
  [
    "Label/packaging",
    "CEDAR",
    "Botanical Soap",
    "HANDMADE   /   100 G",
    560,
    400,
    "#47594B",
    "#F4F1EA",
  ],
  [
    "Menu",
    "SUNDAY",
    "Coffee Bar",
    "ESPRESSO   3     /     LATTE   5",
    480,
    810,
    "#F7F5F0",
    "#744B43",
  ],
  [
    "Other",
    "THANK YOU",
    "For being here",
    "WITH LOVE   /   NORTHLINE",
    660,
    460,
    "#412338",
    "#E2CFB6",
  ],
];
function templates() {
  const stationery = detect([letter], "Northline");
  stationery.type = "Letterhead";
  return [
    card(),
    stationery,
    ...samples.map(([type, title, sub, foot, w, h, bg, ink], i) => {
      const motif = [
        '<path d="M-32 18L0 -24L32 18Z"/>',
        '<circle r="29"/>',
        '<path d="M0 -36Q58 0 0 36Q-58 0 0 -36"/>',
        '<path d="M-24 24Q-38 -25 24 -24Q32 24 -24 24"/>',
        '<path d="M-32 -18H20Q20 28 -6 28Q-32 28 -32 -18M20 -13Q54 -10 19 9"/>',
        '<path d="M0 28L-28 0Q-38 -36 0 -15Q38 -36 28 0Z"/>',
      ][i];
      const design = detect(
        [
          `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${bg}"/><rect x="15" y="15" width="${w - 30}" height="${h - 30}" fill="none" stroke="${ink}" stroke-width="2"/><g transform="translate(${w / 2} ${h * 0.21})" fill="${ink}">${motif}</g><g text-anchor="middle" fill="${ink}"><text x="${w / 2}" y="${h * 0.51}" font-family="Georgia" font-size="${Math.min(60, w * 0.104, h * 0.16)}">${title.replace("&", "&amp;")}</text><text x="${w / 2}" y="${h * 0.67}" font-family="Georgia" font-size="29">${sub}</text><text x="${w / 2}" y="${h * 0.86}" font-family="Arial" font-size="16">${foot}</text></g></svg>`,
        ],
        title,
      );
      design.type = type;
      return design;
    }),
  ];
}
export function Templates({ open }: { open: (d: Design) => void }) {
  return (
    <div className="tiles">
      {templates().map((x) => (
        <button key={x.title} onClick={() => open(x)}>
          <div dangerouslySetInnerHTML={{ __html: render(x, 0) }} />
          {x.type} · {x.title}
        </button>
      ))}
    </div>
  );
}
