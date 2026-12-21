import React, { useState, useEffect } from 'react';
import BackButton from '../components/atoms/BackButton';
import { Building, Mail, Phone, Clock, Globe, Send, CheckCircle2, AlertCircle } from 'lucide-react';
import { useUI } from '../context/UIContext';
import api from '../api';
import GoogleReviewCta from '../components/atoms/GoogleReviewCta';
import WhatsAppIcon from '../components/atoms/WhatsAppIcon';
import { SUPPORT_EMAIL, WHATSAPP_CONTACT_URL, WHATSAPP_CONTACT_DISPLAY } from '../config/site';

const Contact = () => {
  const { addToast } = useUI();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: '',
    message: '',
    website: '', // honeypot — hidden from humans
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [settings, setSettings] = useState({
    COMPANY_NAME: 'EduNexus Pro',
    WEBSITE_URL: 'https://edunexus.kibm.in',
    CONTACT_EMAIL: SUPPORT_EMAIL,
    CONTACT_PHONE: '+91 99999 99999',
    CONTACT_HOURS: 'Monday to Saturday | 10:00 AM – 6:00 PM (IST)'
  });

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const res = await api.get('/contact/settings');
        setSettings(prev => ({ ...prev, ...res.data }));
      } catch (err) {
        console.error('Failed to load contact settings:', err);
      }
    };
    fetchSettings();
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (status?.type === 'error') setStatus(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);

    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim());
    if (!formData.name.trim() || !formData.email.trim() || !formData.message.trim()) {
      setStatus({ type: 'error', message: 'Please fill out your name, email and message.' });
      return;
    }
    if (!emailOk) {
      setStatus({ type: 'error', message: 'Please enter a valid email address.' });
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await api.post('/contact', {
        name: formData.name.trim(),
        email: formData.email.trim(),
        subject: formData.subject.trim(),
        message: formData.message.trim(),
        website: formData.website,
      });
      // Only claim success when the backend confirms the email was delivered.
      if (res.data?.success === true && res.data?.emailDelivered === true) {
        const successMsg = 'Thank you! Your message has been sent to our support team. We will reply to your email shortly.';
        setStatus({ type: 'success', message: successMsg });
        addToast('Message sent successfully!', 'success');
        setFormData({ name: '', email: '', subject: '', message: '', website: '' });
      } else {
        const msg = res.data?.message || 'Message could not be delivered. Please try again.';
        setStatus({ type: 'error', message: msg });
        addToast(msg, 'error');
      }
    } catch (err: any) {
      console.error('Failed to send message:', err);
      const msg = err.response?.data?.message || 'Failed to send message. Please try again or contact us on WhatsApp.';
      setStatus({ type: 'error', message: msg });
      addToast(msg, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // SECURITY: WEBSITE_URL is admin-editable — only render it as a link if it
  // is actually an http(s) URL (a `javascript:` value would execute on click).
  const rawWebsiteUrl = settings.WEBSITE_URL?.trim();
  const safeWebsiteUrl = rawWebsiteUrl && /^https?:\/\//i.test(rawWebsiteUrl) ? rawWebsiteUrl : null;
  const phoneDigits = String(settings.CONTACT_PHONE || '').replace(/\D/g, '');
  const hasConfiguredPhone = Boolean(phoneDigits) && phoneDigits.length >= 10 && phoneDigits.length <= 15 && !/9{7,}/.test(phoneDigits);
  const displayPhone = hasConfiguredPhone ? settings.CONTACT_PHONE : WHATSAPP_CONTACT_DISPLAY;

  const infoIcon = 'p-2.5 bg-nx-raised border border-nx-border text-nx-signal rounded-nx-control mt-1 shrink-0';

  return (
    <div className="py-8 sm:py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Navigation */}
        <div className="flex justify-between items-center border-b border-nx-border pb-4">
          <BackButton />
          <span className="text-[12px] font-semibold text-nx-signal bg-nx-signal/10 border border-nx-signal/30 px-2.5 py-0.5 rounded-full">
            Contact Desk
          </span>
        </div>

        {/* Header */}
        <div className="space-y-2 text-center sm:text-left">
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-nx-text">
            Get in <span className="text-nx-primary">Touch</span>
          </h1>
          <p className="text-nx-text-muted text-sm">
            Have questions? Send us a message or reach us on WhatsApp — we are here to help.
          </p>
        </div>

        {/* Form and Info */}
        <div className="grid gap-6 md:grid-cols-5">
          {/* Contact details */}
          <div className="md:col-span-2 space-y-6">
            <div className="bg-nx-surface border border-nx-border rounded-nx-panel p-6 space-y-6 h-full flex flex-col justify-between">
              <div className="space-y-5">
                <h2 className="text-lg font-bold text-nx-text border-b border-nx-border pb-3">Company Info</h2>

                <div className="flex items-start gap-3">
                  <div className={infoIcon}><Building size={17} /></div>
                  <div>
                    <h3 className="text-[12px] font-semibold text-nx-text-subtle">Company</h3>
                    <p className="text-sm font-semibold text-nx-text">{settings.COMPANY_NAME}</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className={infoIcon}><Globe size={17} /></div>
                  <div>
                    <h3 className="text-[12px] font-semibold text-nx-text-subtle">Website</h3>
                    {safeWebsiteUrl ? (
                      <a href={safeWebsiteUrl} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-nx-signal hover:text-nx-primary hover:underline break-all">
                        {safeWebsiteUrl.replace('https://', '').replace('http://', '')}
                      </a>
                    ) : (
                      <span className="text-sm font-semibold text-nx-text-muted break-all">{rawWebsiteUrl || '—'}</span>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className={infoIcon}><Mail size={17} /></div>
                  <div>
                    <h3 className="text-[12px] font-semibold text-nx-text-subtle">Email</h3>
                    <a href={`mailto:${settings.CONTACT_EMAIL}`} className="text-sm font-semibold text-nx-text hover:text-nx-primary break-all">
                      {settings.CONTACT_EMAIL}
                    </a>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className={infoIcon}><Phone size={17} /></div>
                  <div>
                    <h3 className="text-[12px] font-semibold text-nx-text-subtle">Contact Number</h3>
                    <p className="text-sm font-semibold text-nx-text select-all">{displayPhone}</p>
                  </div>
                </div>

                <GoogleReviewCta />

                <div className="flex items-start gap-3">
                  <div className={infoIcon}><Clock size={17} /></div>
                  <div>
                    <h3 className="text-[12px] font-semibold text-nx-text-subtle">Business Hours</h3>
                    <p className="text-xs text-nx-text-muted mt-1 leading-relaxed">{settings.CONTACT_HOURS}</p>
                  </div>
                </div>
              </div>

              {/* Direct WhatsApp support */}
              <div className="pt-5 border-t border-nx-border space-y-3">
                <p className="text-[12px] font-semibold text-nx-text-subtle text-center">WhatsApp Support</p>
                <a
                  href={WHATSAPP_CONTACT_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-nx-control border border-nx-success/40 bg-nx-success/10 text-nx-success font-semibold text-sm hover:bg-nx-success/20 transition-colors"
                >
                  <WhatsAppIcon size={16} /> Message EduNexus Pro on WhatsApp
                </a>
              </div>
            </div>
          </div>

          {/* Form */}
          <div className="md:col-span-3">
            <div className="bg-nx-surface border border-nx-border rounded-nx-panel p-6 sm:p-8">
              <h2 className="text-lg font-bold text-nx-text border-b border-nx-border pb-3 mb-6">Send Us a Message</h2>

              {status && (
                <div
                  role={status.type === 'error' ? 'alert' : 'status'}
                  className={`mb-4 flex items-start gap-2 rounded-nx-card border p-3 text-sm ${
                    status.type === 'success'
                      ? 'border-nx-success/40 bg-nx-success/10 text-nx-success'
                      : 'border-nx-danger/40 bg-nx-danger/10 text-nx-danger'
                  }`}
                >
                  {status.type === 'success' ? <CheckCircle2 size={16} className="shrink-0 mt-0.5" aria-hidden="true" /> : <AlertCircle size={16} className="shrink-0 mt-0.5" aria-hidden="true" />}
                  <span>{status.message}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                {/* Honeypot field — hidden from humans, catches bots */}
                <div className="hidden" aria-hidden="true">
                  <label htmlFor="contact-website">Website</label>
                  <input
                    id="contact-website"
                    type="text"
                    name="website"
                    tabIndex={-1}
                    autoComplete="off"
                    value={formData.website}
                    onChange={handleChange}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label htmlFor="contact-name" className="text-[12px] font-semibold text-nx-text-muted">Full Name *</label>
                    <input
                      id="contact-name"
                      type="text"
                      name="name"
                      required
                      maxLength={120}
                      value={formData.name}
                      onChange={handleChange}
                      placeholder="Your Name"
                      className="w-full bg-nx-raised border border-nx-border focus:border-nx-signal focus:ring-1 focus:ring-nx-signal rounded-nx-card px-4 py-2.5 text-sm text-nx-text placeholder:text-nx-text-subtle transition-colors outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="contact-email" className="text-[12px] font-semibold text-nx-text-muted">Email Address *</label>
                    <input
                      id="contact-email"
                      type="email"
                      name="email"
                      required
                      maxLength={200}
                      value={formData.email}
                      onChange={handleChange}
                      placeholder="you@college.edu"
                      className="w-full bg-nx-raised border border-nx-border focus:border-nx-signal focus:ring-1 focus:ring-nx-signal rounded-nx-card px-4 py-2.5 text-sm text-nx-text placeholder:text-nx-text-subtle transition-colors outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="contact-subject" className="text-[12px] font-semibold text-nx-text-muted">Subject</label>
                  <input
                    id="contact-subject"
                    type="text"
                    name="subject"
                    maxLength={200}
                    value={formData.subject}
                    onChange={handleChange}
                    placeholder="e.g. Course enrollment, Certificate issue"
                    className="w-full bg-nx-raised border border-nx-border focus:border-nx-signal focus:ring-1 focus:ring-nx-signal rounded-nx-card px-4 py-2.5 text-sm text-nx-text placeholder:text-nx-text-subtle transition-colors outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="contact-message" className="text-[12px] font-semibold text-nx-text-muted">Message *</label>
                  <textarea
                    id="contact-message"
                    name="message"
                    required
                    rows={5}
                    maxLength={5000}
                    value={formData.message}
                    onChange={handleChange}
                    placeholder="How can we help you?"
                    className="w-full bg-nx-raised border border-nx-border focus:border-nx-signal focus:ring-1 focus:ring-nx-signal rounded-nx-card px-4 py-2.5 text-sm text-nx-text placeholder:text-nx-text-subtle transition-colors outline-none resize-y"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 bg-nx-accent hover:bg-nx-accent-strong disabled:opacity-50 text-nx-on-accent font-bold text-sm rounded-nx-control transition-colors active:scale-[0.99]"
                >
                  {isSubmitting ? (
                    <>
                      <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" aria-hidden="true" />
                      Sending…
                    </>
                  ) : (
                    <>
                      Send Message <Send size={15} aria-hidden="true" />
                    </>
                  )}
                </button>
                <p className="text-[12px] text-nx-text-subtle text-center">
                  Your message is emailed directly to our support team at {settings.CONTACT_EMAIL}.
                </p>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Contact;
