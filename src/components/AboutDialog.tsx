import { Sheet } from "./Sheet";

const botUrl = `${import.meta.env.BASE_URL}icons/logo.svg`;
const makerUrl = `${import.meta.env.BASE_URL}bass-moultapps-logo.jpg`;

export function AboutDialog({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title="About" onClose={onClose} class="about">
      <img src={botUrl} alt="Exercise Bot 4000 logo: a robot in a sweatband lifting a barbell" width={160} height={160} />
      <h3>Exercise Bot 4000</h3>
      <p class="muted">A weekly pick list and training plan for runs, strength and mobility. Your data is stored on this device. Runs go to Intervals.icu only when you send them, and videos play from YouTube.</p>
      <img class="maker" src={makerUrl} alt="Bass Moultapps logo: a stained-glass peacock in shades of blue" width={72} height={71} />
      <p>
        Made by <strong>Bass Moultapps</strong>.
      </p>
      <button type="button" class="btn" onClick={onClose}>
        Close
      </button>
    </Sheet>
  );
}
