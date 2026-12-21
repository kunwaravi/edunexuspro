import { Link } from 'react-router-dom';
import BackButton from '../components/atoms/BackButton';
import { BookOpen, Award, ShieldCheck, Target, Heart } from 'lucide-react';

const About = () => {
  return (
    <div className="min-h-screen bg-nx-bg text-nx-text py-12 px-4 sm:px-6 lg:px-8 selection:bg-blue-500/20 selection:text-nx-signal">
      <div className="max-w-3xl mx-auto space-y-10">
        
        {/* Navigation */}
        <div className="flex justify-between items-center border-b border-nx-border pb-4">
          <BackButton />
          <span className="text-[12px] font-semibold text-nx-signal bg-nx-signal/10 border border-nx-signal/30 px-2.5 py-0.5 rounded-full">
            Who We Are
          </span>
        </div>

        {/* Header Hero */}
        <div className="space-y-4 text-center sm:text-left">
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-nx-text leading-none">
            Empowering the Next <br />
            <span className="text-nx-primary">
              Generation of Engineers
            </span>
          </h1>
          <p className="text-nx-text-muted text-sm sm:text-base max-w-2xl leading-relaxed">
            Discover how EduNexus Pro is bridging the gap between academic theory and practical industry excellence.
          </p>
        </div>

        {/* Main Content Card */}
        <div className="bg-nx-surface border border-nx-border rounded-3xl p-6 sm:p-10 space-y-8 backdrop-blur-sm relative overflow-hidden">
          <div className="absolute -right-16 -top-16 w-36 h-36 bg-blue-500/5 rounded-full blur-2xl" />
          <div className="absolute -left-16 -bottom-16 w-36 h-36 bg-emerald-500/5 rounded-full blur-2xl" />

          {/* Mission Description */}
          <div className="space-y-4">
            <h2 className="text-xl sm:text-2xl font-bold text-nx-text flex items-center gap-3">
              <Target size={22} className="text-nx-signal" />
              Our Mission
            </h2>
            <p className="text-nx-text-muted text-sm sm:text-base leading-relaxed">
              <strong>EduNexus Pro</strong> is a premier online learning platform dedicated to offering highly affordable, industry-oriented <strong>4-Week Industrial Training</strong> programs specifically designed for Engineering students.
            </p>
            <p className="text-nx-text-muted text-xs sm:text-sm leading-relaxed">
              We understand the challenges faced by engineering graduates in today's competitive job market. Our curriculum is tailored to bypass traditional theoretical paths, focusing instead on practical skill-building, real-world technologies, and hands-on projects.
            </p>
          </div>

          <hr className="border-nx-border" />

          {/* Key Pillars */}
          <div className="grid gap-6 sm:grid-cols-2">
            
            <div className="p-5 rounded-2xl bg-nx-surface border border-nx-border space-y-3 hover:border-nx-border-strong hover:bg-nx-surface transition-all duration-300">
              <div className="p-2.5 bg-nx-signal/10 border border-nx-signal/30 text-nx-signal rounded-xl w-fit">
                <BookOpen size={20} />
              </div>
              <h3 className="font-bold text-nx-text text-base">Structured Learning</h3>
              <p className="text-nx-text-muted text-xs sm:text-sm leading-relaxed">
                Step-by-step learning modules built by industry professionals, allowing you to learn at your own pace with maximum efficiency.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-nx-surface border border-nx-border space-y-3 hover:border-nx-border-strong hover:bg-nx-surface transition-all duration-300">
              <div className="p-2.5 bg-nx-success/10 border border-nx-success/30 text-nx-success rounded-xl w-fit">
                <Award size={20} />
              </div>
              <h3 className="font-bold text-nx-text text-base">Verified Certifications</h3>
              <p className="text-nx-text-muted text-xs sm:text-sm leading-relaxed">
                Receive an industry-recognized Course Completion Certificate equipped with a unique verifiable link to showcase on your resume.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-nx-surface border border-nx-border space-y-3 hover:border-nx-border-strong hover:bg-nx-surface transition-all duration-300">
              <div className="p-2.5 bg-nx-signal/10 border border-nx-signal/30 text-nx-signal rounded-xl w-fit">
                <ShieldCheck size={20} />
              </div>
              <h3 className="font-bold text-nx-text text-base">Affordable & Accessible</h3>
              <p className="text-nx-text-muted text-xs sm:text-sm leading-relaxed">
                High-quality technical training designed to be accessible to every student, without hefty price tags.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-nx-surface border border-nx-border space-y-3 hover:border-nx-border-strong hover:bg-nx-surface transition-all duration-300">
              <div className="p-2.5 bg-nx-primary/10 border border-nx-primary/30 text-nx-primary rounded-xl w-fit">
                <Heart size={20} />
              </div>
              <h3 className="font-bold text-nx-text text-base">Student-Centric Approach</h3>
              <p className="text-nx-text-muted text-xs sm:text-sm leading-relaxed">
                Dedicated support to guide you throughout your training journey and clarify queries.
              </p>
            </div>

          </div>

          <hr className="border-nx-border" />

          {/* Closing note */}
          <div className="text-center space-y-4">
            <p className="text-nx-text-muted text-xs sm:text-sm italic">
              "We believe that real learning happens when curiosity meets structured training. EduNexus Pro is built to guide you there."
            </p>
            <div className="pt-2">
              <Link 
                to="/register" 
                className="inline-flex items-center justify-center px-6 py-2.5 bg-nx-accent hover:bg-nx-accent-strong text-nx-on-accent font-bold text-xs uppercase tracking-widest rounded-xl transition duration-300 shadow-lg shadow-blue-500/20 hover:shadow-blue-500/30"
              >
                Join EduNexus Pro Today
              </Link>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
};

export default About;
