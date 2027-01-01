import { mount } from "nsh";
import { AbsoluteFill, Audio, Composition, Svg, loadFontFile, useCurrentFrame } from "supermotion";
import data from "./assets/data.json";
import metricsJson from "./assets/metrics.json";
import { animate, animateTransform, breakLines, matrix, occupiedHeight, skew, textWidth, translate, xHeight, type FontMetrics } from "./fframes";

const WIDTH = 1920;
const HEIGHT = 1080;
const FPS = 24;
const FRAMES = 185;
const SPONSOR_FRAMES = 91;

const TITLE_Y = 350;
const CAMEL_PATH =
  "M663.134 750.24C660.25 738.885 666.014 724.693 660.25 713.341C657.367 701.986 648.72 701.986 645.84 693.471C634.31 670.763 619.899 645.219 619.899 616.833C619.899 594.125 611.252 571.418 608.372 548.711C608.372 537.356 608.372 526.004 608.372 514.648C608.372 508.972 608.372 503.296 605.489 497.62C605.489 494.781 605.489 489.105 602.605 489.105L605.489 480.589C605.489 477.749 631.429 477.749 640.076 477.749C654.487 477.749 666.014 477.749 680.424 480.589C709.248 480.589 732.305 480.589 761.126 477.749C821.651 469.234 847.592 443.69 862.002 435.174C916.764 398.275 942.704 332.99 942.704 332.99C951.351 313.122 951.351 276.22 971.525 262.028C994.583 242.16 1032.05 244.997 1057.99 233.645C1072.4 227.969 1083.93 222.29 1101.23 225.129C1112.75 227.969 1132.93 242.16 1138.69 222.29C1135.81 219.453 1132.93 216.613 1130.05 213.774C1153.1 210.937 1130.05 162.683 1121.4 151.331C1106.99 137.136 1086.81 128.621 1063.75 122.945C1034.93 114.429 1009 105.913 983.055 111.593C936.941 120.108 939.821 94.5612 913.884 94.5612C882.179 94.5612 824.535 97.4008 813.004 128.621C807.241 142.815 804.361 142.815 795.714 154.168C789.947 162.683 795.714 171.199 792.831 182.551C789.947 193.906 784.184 233.645 778.42 247.836C769.773 270.544 758.243 298.927 738.069 298.927C709.248 301.767 686.191 304.606 663.134 296.091C648.72 290.415 625.663 281.899 614.136 279.059C559.374 256.352 550.727 233.645 550.727 233.645C544.964 225.129 530.553 208.098 524.787 188.23C519.023 165.523 507.493 148.492 504.613 137.136C498.849 125.784 490.202 105.913 481.555 86.0456C470.025 60.4987 455.615 40.6309 444.088 32.1153C426.794 17.9236 412.383 -4.7837 377.796 0.892351C372.032 0.892351 348.975 3.73194 331.681 17.9236C320.151 26.4393 317.271 46.307 305.741 63.3383C299.977 71.8539 288.447 100.237 279.803 122.945C274.037 139.976 271.156 151.331 262.509 157.007C256.743 162.683 250.979 168.359 242.332 165.523C236.569 162.683 230.805 159.844 225.042 157.007C216.394 151.331 199.1 120.108 187.572 100.237C178.925 80.3695 158.75 51.983 147.221 37.7914C129.928 15.084 121.282 9.40799 95.342 9.40799C43.4626 9.40799 37.6982 37.7914 14.6409 80.3695C3.11221 100.237 0.22982 128.621 -19.9454 151.331C-28.592 162.683 -66.0603 216.613 -92 225.129V616.833V613.996C-89.1178 608.317 -89.1178 602.641 -86.2356 599.802C-74.7069 579.934 -51.6496 560.066 -40.1206 537.356C-34.3564 526.004 -25.7099 514.648 -19.9454 500.457C-17.0633 491.941 -14.1809 474.913 -8.41675 466.397C-2.65227 455.042 8.87639 452.205 20.4053 449.366C40.5806 446.526 54.9913 474.913 78.0489 486.265C86.6955 491.941 132.81 506.136 147.221 508.972C170.279 514.648 193.336 517.488 216.394 523.164C227.922 526.004 239.452 526.004 253.863 528.843C265.39 528.843 308.624 531.68 308.624 534.519C288.447 545.871 274.037 574.258 265.39 596.965C256.743 619.672 250.979 645.219 242.332 665.087C230.805 687.794 207.747 699.15 210.629 727.533C210.629 738.885 213.512 750.24 210.629 761.592C207.747 775.787 201.983 784.303 199.1 798.495C193.336 815.523 187.572 869.453 181.807 883.648L227.922 877.969C233.685 866.617 236.569 815.523 239.452 809.847C248.099 784.3 259.626 764.432 276.92 744.564C294.214 724.693 294.214 701.986 302.861 679.279C314.388 653.732 328.798 636.704 343.208 613.996C369.149 574.258 386.443 520.327 438.321 508.972C444.088 508.972 475.792 531.68 490.202 545.871C507.493 562.903 524.787 579.934 536.317 602.641C556.491 645.219 576.668 707.662 582.431 738.885C585.315 758.756 588.195 758.756 602.605 775.787C608.372 781.463 619.899 804.171 625.663 812.686C628.546 821.202 637.193 841.07 640.076 852.425C642.956 858.101 651.603 877.969 657.367 895H700.601C683.308 846.746 668.897 798.495 663.134 750.24Z";

const METRICS = metricsJson as Record<string, FontMetrics>;

interface Talk {
  abstract: string;
  proposal_title: string;
  speaker_name: string;
  social_links: string | null;
  avatar: string | null;
}

const STAGE_W = 1920;
const STAGE_H = (STAGE_W * data.stageSize[1]) / data.stageSize[0];
const SPONSORS_W = 1150;
const SPONSORS_H = (SPONSORS_W * data.sponsorsSize[1]) / data.sponsorsSize[0];

const SPONSOR_SPRING = { mass: 4, stiffness: 30, damping: 25 };
const LOGO_SPRING = { mass: 0.8, stiffness: 100, damping: 16 };
const BRACKET_SPRING = { mass: 4, stiffness: 80, damping: 55 };

const warsawMove = animateTransform([{ at: 0.4, from: translate(0, 0), to: translate(0, 200), ease: SPONSOR_SPRING }]);
const funMove = animateTransform([{ at: 0.4, from: translate(0, 0), to: translate(320, -350), ease: SPONSOR_SPRING }]);
const warsawOpacity = animate([{ at: 2.0, end: 2.2, from: 0, to: 1, ease: "linear" }]);
const camelOpacity = animate([{ at: 1.0, end: 2.5, from: 0, to: 1, ease: "linear" }]);
const partnersOpacity = animate([{ at: 1.2, end: 1.4, from: 0, to: 1, ease: "linear" }]);
const sponsorsMove = animateTransform([{ at: 1.2, from: translate(0, 600), to: translate(0, 0), ease: LOGO_SPRING }]);
const bracketDash = animate([{ at: 0, from: 300, to: 0, ease: BRACKET_SPRING }]);
const tilt = animate([
  { at: 0.3, from: 0.4, to: 1.2, ease: "linear" },
  { at: 2.3, end: 4.1, from: 1.2, to: 0.8, ease: "linear" },
]);

function byteLength(text: string): number {
  let n = 0;
  for (const ch of text) {
    const c = ch.codePointAt(0) ?? 0;
    n += c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
  }
  return n;
}

function findTalk(query: string): Talk {
  const talks = data.talks as Talk[];
  if (/^\+?\d+$/.test(query)) {
    const talk = talks[Number(query)];
    if (!talk) throw new Error(`there are ${talks.length} talks, index ${query} is out of range`);
    return talk;
  }
  const needle = query.toLowerCase();
  const talk = talks.find((t) => t.speaker_name.toLowerCase().includes(needle));
  if (!talk) throw new Error(`no talk by a speaker matching "${query}"`);
  return talk;
}

function esc(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function middle(font: FontMetrics, size: number): string {
  return `dy="${-xHeight(font, size) / 2}"`;
}

function sponsor(frame: number): string {
  const t = frame / FPS;
  const montserrat = METRICS.Montserrat;
  const inter = METRICS["Inter 18pt"];
  return `<image width="1920" height="1080" x="0" y="0" xlink:href="${data.gradient}"/>
  <g opacity="${warsawOpacity(t)}"><text x="70%" y="12%" font-size="70" fill="#FFFFFF" transform="${matrix(warsawMove(t))}"><tspan font-weight="600" font-family="Montserrat">Warsaw </tspan><tspan font-family="JetBrains Mono">2025</tspan></text></g>
  <text font-family="Montserrat" font-weight="400" x="50%" y="50%" ${middle(montserrat, 200)} text-anchor="middle" font-size="200" fill="#fff" transform="${matrix(funMove(t))}">FUN <tspan fill="#C24F1E">OCaml</tspan></text>
  <svg y="250" width="1140" height="828" viewBox="0 0 1140 828" fill="none"><g opacity="${camelOpacity(t)}"><path id="${frame}" fill="#562F1F" d="${CAMEL_PATH}"/></g></svg>
  <g opacity="${partnersOpacity(t)}"><text x="50%" y="620" font-size="60" font-family="Inter 18pt" font-weight="600" fill="#d43f00" ${middle(inter, 60)}>Sponsors and Partners</text></g>
  <image x="720" y="670" width="${SPONSORS_W}" height="${SPONSORS_H}" transform="${matrix(sponsorsMove(t))}" xlink:href="${data.sponsors}"/>`;
}

function wrapped(text: string, font: FontMetrics, size: number, family: string, weight: number, width: number, x: number, y: number, fill: string): { svg: string; height: number } {
  const lines = breakLines(text, font, size, width, 1.2, "left");
  const spans = lines.map((l) => `<tspan x="${x}" y="${y}" dx="${l.dx}" dy="${l.dy}">${esc(l.text)}</tspan>`).join("");
  return {
    svg: `<text x="${x}" y="${y}" fill="${fill}" font-size="${size}" font-family="${family}" font-weight="${weight}" text-anchor="start" opacity="1">${spans}</text>`,
    height: occupiedHeight(lines, 1.2, size),
  };
}

function speaker(frame: number, talk: Talk): string {
  const t = frame / FPS;
  const titleFont = METRICS["Inter 18pt"];
  const bodyFont = METRICS["Inter 24pt"];
  const nameFont = METRICS["Inter 24pt Bold"];
  const titleBytes = byteLength(talk.proposal_title);
  const abstractBytes = byteLength(talk.abstract);
  const titleSize = titleBytes < 50 || abstractBytes <= 300 ? 70 : 56;
  const title = wrapped(talk.proposal_title, titleFont, titleSize, "Inter 18pt", 800, 970, 90, TITLE_Y, "white");
  const abstractY = TITLE_Y + title.height;
  const abstractSize = abstractBytes > 600 ? 32 : abstractBytes > 300 ? 36 : 48;
  const abstract = wrapped(talk.abstract, bodyFont, abstractSize, "Inter 24pt", 400, 1000, 90, abstractY, "white");
  const abstractBottom = abstractY + abstract.height;
  const nameWidth = textWidth(nameFont, 54, talk.speaker_name) + 32;
  const avatar = (talk.avatar && data.avatars[talk.avatar]) || data.placeholder;
  const dash = bracketDash(t);
  const card = matrix(skew(tilt(t), -tilt(t) + 0.4));
  return `<image width="1920" height="${STAGE_H}" x="0" y="0" xlink:href="${data.stage}"/>
  ${title.svg}
  <svg x="1000" y="250" width="140" height="134" viewBox="0 0 140 134" fill="none"><path d="M-4.94719e-06 2H134.8C136.567 2 138 3.43269 138 5.2V134" stroke="#FFFBFB" stroke-width="3" stroke-dasharray="300" stroke-dashoffset="${dash}"/></svg>
  <svg x="40" y="${abstractBottom - 110}" width="140" height="134" viewBox="0 0 140 134" fill="none"><path d="M137.2 132H5.19999C3.43268 132 2 130.567 2 128.8V0" stroke="#FFFBFB" stroke-width="3" stroke-dasharray="300" stroke-dashoffset="${dash}"/></svg>
  ${abstract.svg}
  <defs><clipPath id="speaker"><circle r="220" cx="1540" cy="470"/></clipPath><filter id="shadow"><feDropShadow dx="3" dy="3" stdDeviation="8" flood-color="#000" flood-opacity="0.5"/></filter></defs>
  <g transform="${card}">
    <rect filter="url(#shadow)" rx="60" ry="60" x="1200" y="162" width="661" height="770" fill="#525764"/>
    <g clip-path="url(#speaker)"><image x="1320" y="250" width="440" height="440" xlink:href="${avatar}"/></g>
    <rect x="${1534 - Math.floor(nameWidth / 2)}" y="773" width="${nameWidth}" height="90" rx="20" ry="20" fill="white"/>
    <text ${middle(nameFont, 54)} fill="#D54000" text-anchor="middle" x="1534" y="820" font-weight="700" font-family="Inter 24pt" font-size="54">${esc(talk.speaker_name)}</text>
  </g>`;
}

export function conferenceSvg(frame: number, talk: Talk): string {
  const parts: string[] = [];
  if (frame < SPONSOR_FRAMES) parts.push(sponsor(frame));
  if (frame >= SPONSOR_FRAMES) parts.push(speaker(frame - SPONSOR_FRAMES, talk));
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${WIDTH}" height="${HEIGHT}">${parts.join("")}</svg>`;
}

function Splash(props: { talk: string }) {
  const talk = findTalk(props.talk);
  for (const font of ["Montserrat-Regular", "JetBrainsMono-Regular", "Inter_24pt-Regular", "Inter_24pt-Bold", "Inter_18pt-ExtraBold"]) {
    loadFontFile(`assets/fonts/${font}.ttf`);
  }
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ backgroundColor: "#0a1428" }}>
      <Svg src={() => conferenceSvg(frame(), talk)} width={WIDTH} height={HEIGHT} style={{ position: "absolute", left: 0, top: 0 }} />
      <Audio src="assets/track.mp3" from={0} />
    </AbsoluteFill>
  );
}

mount(() => (
  <Composition id="conference-splash-screen" width={WIDTH} height={HEIGHT} fps={FPS} durationInFrames={FRAMES} component={Splash} defaultProps={{ talk: "0" }} />
));
