import FadeIn from './FadeIn';

const steps = [
  { title: 'Create a board', desc: 'Start with To Do, In Progress and Done columns, ready to fill.' },
  { title: 'Invite your team', desc: 'Add teammates by email so they can see and edit the board.' },
  { title: 'Work together live', desc: 'Move tasks, chat and watch each other’s cursors in real time.' },
];

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="py-16 px-6 border-y border-surface-800/50">
      <div className="max-w-5xl mx-auto">
        <FadeIn className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-bold">How it works</h2>
        </FadeIn>
        {/* <ol> because the order matters; screen readers announce "list, 3 items".
            An <ol> may only contain <li> elements directly, so we animate the whole list. */}
        <FadeIn delay={0.1}>
          <ol className="grid md:grid-cols-3 gap-8">
            {steps.map((step, i) => (
              <li key={step.title} className="text-center">
                <div className="text-4xl font-bold gradient-text mb-2">{i + 1}</div>
                <h3 className="font-semibold mb-1">{step.title}</h3>
                <p className="text-sm text-surface-400">{step.desc}</p>
              </li>
            ))}
          </ol>
        </FadeIn>
      </div>
    </section>
  );
}
