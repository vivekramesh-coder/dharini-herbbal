import { useLanguage } from '../context/LanguageContext';
import './OurJourney.css';
import JourneyReels from './JourneyReels';
import teamPhoto from '../assets/grp.webp';

const FIRST_EMPLOYEE_REELS = [
  'https://vedanmart.com/videos/new1.mp4',
  'https://vedanmart.com/videos/new4..mp4',
];

const WOMEN_POWER_REELS = [
  'https://vedanmart.com/videos/new2.mp4',
];

const WOMEN_POWER_PARAGRAPHS = [
  'Every forest begins with a solitary seed.',
  "Ours was Mrs. A. Poonkodi, the first woman to join Dharani Herbbals. She did not await the soil's readiness; she cultivated it herself.",
  'Then came another, and another, until the vision took root.',
  'Today, more than seventy-five women flourish within our fold. Their resilience anchors us, their craftsmanship defines every product, and their ingenuity heralds all that is yet to blossom.',
  'We did not merely assemble a team. We nurtured a forest.',
];

export default function OurJourney() {
  const { t } = useLanguage();
  return (
    <div className="journey-editorial-container">
      <div className="journey-editorial-content">

        {/* Section 1: The First Employee (new1.mp4 -> new4.mp4 loop) */}
        <JourneyReels reels={FIRST_EMPLOYEE_REELS} autoplayOnMount={true} />

        {/* Section 2: Women Who Power Dharani Herbbals (new2.mp4) */}
        <JourneyReels
          reels={WOMEN_POWER_REELS}
          silentMode={true}
          eyebrow="It all began with a visionary. A story that keeps blooming."
          titleLines={[
            'Meet the women who power Dharani Herbbals.',
            'From Humble Roots, a Flourishing Legacy',
          ]}
          paragraphs={WOMEN_POWER_PARAGRAPHS}
          closingLines={[
            'Dharani Herbbals',
            '70 Women. One Forest. One Enduring Spirit.',
          ]}
          autoplayOnMount={false}
        />

        <p className="journey-ed-intro reveal" style={{animationDelay: '0.2s'}} dangerouslySetInnerHTML={{ __html: t('journeyIntro') }} />

        <h2 className="journey-ed-quote reveal" style={{animationDelay: '0.3s'}}>
          {t('journeyQuote')}
        </h2>

        <div className="journey-ed-narrative">
          <p className="reveal" style={{animationDelay: '0.4s'}}>
            {t('journeyP1')}
          </p>
          
          <p className="reveal" style={{animationDelay: '0.5s'}}>
            {t('journeyP2')}
          </p>
          
          <p className="reveal" style={{animationDelay: '0.6s'}}>
            {t('journeyP3')}
          </p>
        </div>

        <div className="journey-ed-image-wrapper reveal" style={{animationDelay: '0.7s'}}>
          <img src={teamPhoto} alt="Our Journey" className="journey-ed-image" loading="lazy" decoding="async" />
        </div>

        <p className="journey-ed-closing reveal" style={{animationDelay: '0.8s'}}>
          {t('journeyClosing')}
        </p>

      </div>
    </div>
  );
}