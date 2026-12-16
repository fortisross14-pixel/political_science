// What your ad campaign will look like: a small mock-up for each medium you picked, with your
// face, your name and the message you chose. Pure decoration: the numbers live beside it.
import { Heart, MessageCircle, Mic, Repeat2 } from 'lucide-react';
import type { Media, Topic } from '../engine/plays';
import { Face } from './art';

export interface AdCopy {
  you: string;
  party: string;
  office: string;
  place: string;
  topic: Topic;
  issue?: string;
  target?: string;
}

function lines(c: AdCopy): { head: string; sub: string; attack: boolean } {
  const last = c.you.split(' ').pop()!;
  if (c.topic === 'attack' && c.target) {
    const t = c.target.split(' ').pop()!;
    return { head: `${t}: wrong for ${c.place}`, sub: `Ask what ${t} has really done. Paid for by ${c.you} for ${c.office}.`, attack: true };
  }
  if ((c.topic === 'core' || c.topic === 'second') && c.issue) return { head: `${last}: ${c.issue} first`, sub: `${c.you} for ${c.office}. A plan for ${c.place}.`, attack: false };
  return { head: `${last} for ${c.office}`, sub: `${c.you}. Working for ${c.place}.`, attack: false };
}

const ink = (party: string) => (party === 'D' ? '#2f5bea' : party === 'R' ? '#e0393e' : '#4a5a85');

function Mock({ m, c }: { m: Media; c: AdCopy }) {
  const { head, sub, attack } = lines(c);
  const color = attack ? '#111' : ink(c.party);
  const face = attack && c.target ? <Face name={c.target} party="I" size={46} ring={false} /> : <Face name={c.you} party={c.party} size={46} />;
  switch (m) {
    case 'billboard':
      return (
        <div className="ad ad-billboard">
          <div className="ad-board" style={{ background: color }}>
            {face}
            <b>{head}</b>
          </div>
          <div className="ad-posts"><i /><i /></div>
        </div>
      );
    case 'print':
      return (
        <div className="ad ad-print">
          <div className="ad-mast">The {c.place} Courier</div>
          <div className="ad-cols"><i /><i /><i /></div>
          <div className="ad-box" style={{ borderColor: color }}>
            {face}
            <div><b style={{ color }}>{head}</b><span>{sub}</span></div>
          </div>
        </div>
      );
    case 'tv':
      return (
        <div className="ad ad-tv">
          <div className={`ad-screen ${attack ? 'grim' : ''}`}>
            <Face name={attack && c.target ? c.target : c.you} party={attack ? 'I' : c.party} size={70} ring={!attack} />
            <div className="ad-lower" style={{ background: color }}><b>{head}</b></div>
          </div>
          <div className="ad-stand" />
        </div>
      );
    case 'radio':
      return (
        <div className="ad ad-radio">
          <Mic size={22} aria-hidden />
          <div className="ad-wave">{Array.from({ length: 22 }, (_, i) => <i key={i} style={{ height: `${20 + ((i * 37) % 70)}%`, animationDelay: `${(i % 6) * 0.12}s` }} />)}</div>
          <span>“{head}. {sub}”</span>
        </div>
      );
    case 'online':
      return (
        <div className="ad ad-online">
          <div className="ad-chrome"><i /><i /><i /><span>news.{c.place.toLowerCase().replace(/[^a-z]/g, '')}.com</span></div>
          <div className="ad-page">
            <div className="ad-lines"><i /><i /><i /><i /></div>
            <div className="ad-banner" style={{ background: color }}>{face}<b>{head}</b></div>
          </div>
        </div>
      );
    case 'social':
      return (
        <div className="ad ad-social">
          <div className="ad-phone">
            <div className="ad-post-head"><Face name={c.you} party={c.party} size={26} /><b>{c.you}</b><span>Sponsored</span></div>
            <p>{attack ? head + '. ' : ''}{attack ? '' : head + '. '}{sub}</p>
            <div className="ad-photo" style={{ background: color }}>{face}</div>
            <div className="ad-acts"><Heart size={14} /> 1.2k <MessageCircle size={14} /> 214 <Repeat2 size={14} /> 96</div>
          </div>
        </div>
      );
  }
}

export function AdPreview({ media, copy }: { media: Media[]; copy: AdCopy }) {
  if (!media.length) return null;
  return (
    <div className="ad-preview" aria-label="What your ads will look like">
      {media.map((m) => <Mock key={m} m={m} c={copy} />)}
    </div>
  );
}
