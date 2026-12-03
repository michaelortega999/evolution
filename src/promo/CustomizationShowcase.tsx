import { useState } from "react";
import { CUSTOMIZATION_DEFAULTS, CUSTOMIZATION_PRESETS, customizationStyle } from "@/lib/use-theme";
import { CARD_STYLES, type CardStyle } from "@/lib/utils";
import type { AppearanceCustomization } from "@/lib/evolution-data";
import "@/styles/card-geometry.css";

/** Uses the application's actual palette resolver and card geometry, with illustrative content. */
export function CustomizationShowcase() {
  const [appearance, setAppearance] = useState<AppearanceCustomization>({ ...CUSTOMIZATION_DEFAULTS, background: "grid" });
  const [corner, setCorner] = useState<CardStyle>("jarvis");
  return <section id="customization" className="promo-customization">
    <div><p className="promo-eyebrow">Your workspace, your identity</p><h2>Make it feel like you.</h2>
      <p>Choose a theme, shape your cards and fine-tune the colors. Keep your plans in a space you want to return to.</p></div>
    <div className="promo-customization-layout">
      <div className="promo-customization-controls">
        <label>Theme<select value="" onChange={e => { const p = CUSTOMIZATION_PRESETS.find(p => p.id === e.target.value); if(p) setAppearance(a => ({...a, primary:p.primary, secondary:p.secondary})); }}><option value="" disabled>Choose a theme</option>{CUSTOMIZATION_PRESETS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
        <label>Card corners<select value={corner} onChange={e => setCorner(e.target.value as CardStyle)}>{CARD_STYLES.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <label>Background<select value={appearance.background} onChange={e => setAppearance(a => ({...a, background:e.target.value as AppearanceCustomization["background"]}))}>{["grid","gradient","glass","minimal"].map(x => <option key={x}>{x}</option>)}</select></label>
        <label>Primary color<input type="color" value={appearance.primary} onChange={e => setAppearance(a => ({...a, primary:e.target.value}))}/></label>
        <label>Text color<input type="color" value={appearance.secondary} onChange={e => setAppearance(a => ({...a, secondary:e.target.value}))}/></label>
      </div>
      <div className="promo-customization-preview" style={customizationStyle(appearance)}>
        <p>Your personal workspace</p>
        <div className="promo-customization-cards">{["Today's priorities", "Long-term goals", "Ideas & notes"].map((title, i) => <article className={`card-surface card-style-${corner}`} key={title}><h3>{title}</h3><p>{["Choose what deserves your attention.","Connect daily action to your ambitions.","Give your next idea a place to grow."][i]}</p></article>)}</div>
        <small>Interactive product styling • illustrative content • changes stay in this demo.</small>
      </div>
    </div>
  </section>;
}
