import { KeyRound, Layers, MessageSquare, MousePointer2, RefreshCw, ShieldCheck, Users } from 'lucide-react';
import FadeIn from './FadeIn';

// Every feature listed here is one this project actually builds.
const features = [
  {
    icon: MousePointer2,
    title: 'Live cursors',
    description: 'See where your teammates are on the board as they move, with their name next to each cursor.',
    color: 'from-brand-500 to-cyan-500',
  },
  {
    icon: Layers,
    title: 'Kanban boards',
    description: 'Drag-and-drop tasks between columns, with priorities, labels, assignees and due dates.',
    color: 'from-cyan-500 to-teal-500',
  },
  {
    icon: MessageSquare,
    title: 'Team chat',
    description: 'A chat panel on every board, so discussions stay next to the work they are about.',
    color: 'from-teal-500 to-emerald-500',
  },
  {
    icon: Users,
    title: 'Shared boards',
    description: 'Invite teammates to a board and work on it together, each with their own role.',
    color: 'from-emerald-500 to-brand-500',
  },
];

const highlights = [
  { icon: RefreshCw, title: 'Instant sync', desc: 'Changes reach everyone on the board over WebSockets.' },
  { icon: ShieldCheck, title: 'Secure sign-in', desc: 'Hashed passwords, signed session cookies, protected pages.' },
  { icon: KeyRound, title: 'Roles', desc: 'Owner, admin and member roles for every board.' },
];

export default function Features() {
  return (
    <section id="features" className="py-24 px-6">
      <div className="max-w-7xl mx-auto">
        <FadeIn className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">Everything your team needs</h2>
          <p className="text-surface-400 max-w-xl mx-auto">
            The essentials for planning work together, without the clutter.
          </p>
        </FadeIn>

        <div className="grid md:grid-cols-2 gap-6">
          {features.map((feature, i) => (
            <FadeIn key={feature.title} delay={i * 0.1} className="glass-card-hover p-8 rounded-2xl group">
              <div
                className={`w-12 h-12 rounded-xl bg-gradient-to-br ${feature.color} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300`}
              >
                <feature.icon className="w-6 h-6 text-white" />
              </div>
              <h3 className="text-xl font-semibold mb-2">{feature.title}</h3>
              <p className="text-surface-400 leading-relaxed">{feature.description}</p>
            </FadeIn>
          ))}
        </div>

        <div className="grid md:grid-cols-3 gap-6 mt-6">
          {highlights.map((item, i) => (
            <FadeIn key={item.title} delay={i * 0.1} className="glass-card p-6 rounded-xl text-center">
              <item.icon className="w-8 h-8 text-brand-400 mx-auto mb-3" />
              <h4 className="font-semibold mb-1">{item.title}</h4>
              <p className="text-sm text-surface-400">{item.desc}</p>
            </FadeIn>
          ))}
        </div>
      </div>
    </section>
  );
}
