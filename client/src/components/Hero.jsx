import { Icon, Img, PrimaryButton, GhostButton } from './ui'
import { IMAGES } from '../data'

export default function Hero() {
  return (
    <section id="home" className="relative overflow-hidden pb-24 pt-36 lg:pt-44">
      <div className="absolute inset-0 -z-10">
        <Img src={IMAGES.hero} alt="" className="h-full w-full object-cover object-[70%_center] opacity-60" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#070707] via-[#070707]/80 to-[#070707]/20" />
        <div className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-[#070707] to-transparent" />
        <div className="absolute -left-20 top-1/3 h-80 w-80 rounded-full bg-teal-brand/15 blur-3xl" />
      </div>

      <div className="mx-auto max-w-[1480px] px-5 lg:px-10">
        <div className="animate-fade-up max-w-2xl">
          <span className="glass mb-6 inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold uppercase tracking-widest text-teal-brand">
            <Icon name="Sparkles" className="h-4 w-4" /> Doorstep car care
          </span>
          <h1 className="text-5xl font-extrabold leading-[1.08] tracking-tight sm:text-6xl lg:text-[4.2rem]">
            A spotless car.
            <br />
            Without leaving <span className="text-teal-brand">home.</span>
          </h1>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-ink/70">
            Premium car care, right at your doorstep. Pick your wash, choose a time, and relax.
          </p>

          <div className="mt-10 flex flex-wrap gap-4">
            <a href="#booking">
              <PrimaryButton className="px-8">
                Book your wash <Icon name="ArrowRight" className="h-5 w-5" />
              </PrimaryButton>
            </a>
            <a href="#services">
              <GhostButton>Explore services</GhostButton>
            </a>
          </div>

          <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-3 text-sm font-medium text-ink/80">
            <span className="flex items-center gap-2">
              <Icon name="Star" className="h-5 w-5 fill-teal-brand text-teal-brand" />
              <b className="text-ink">4.9</b> from 2,400+ washes
            </span>
            <span className="flex items-center gap-2">
              <Icon name="ShieldCheck" className="h-5 w-5 text-teal-brand" />
              Insured professionals
            </span>
          </div>
        </div>
      </div>
    </section>
  )
}