import { useState } from 'react';
import { ChevronDown, Headphones, Mail, MessageSquare, PhoneCall, Send } from 'lucide-react';
import { StatusLabel } from '../../components/common/StatusLabel';
import { UserPageHeader } from '../../components/user/UserPageHeader';
import { SUPPORT_FAQS } from '../../data/sampleData';
import { useAppState } from '../../hooks/useAppState';
import { useToast } from '../../hooks/useToast';
import { cn } from '../../utils/cn';

export function SupportPage() {
  const { tickets, addSupportTicket, platformSettings } = useAppState();
  const { showToast } = useToast();

  const [category, setCategory] = useState('উইথড্র ও পেমেন্ট');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [openFaq, setOpenFaq] = useState<string | null>(SUPPORT_FAQS[0].id);

  const handleSubmitTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) {
      showToast({
        title: 'বিষয় এবং বিস্তারিত বার্তা লিখুন',
        variant: 'warning',
      });
      return;
    }
    addSupportTicket({
      category,
      subject: subject.trim(),
      message: message.trim(),
    });
    setSubject('');
    setMessage('');
    showToast({
      title: 'সাপোর্ট টিকেট জমা হয়েছে',
      description: 'আপনার টিকেট নিচের তালিকায় যুক্ত হয়েছে।',
      variant: 'success',
    });
  };

  return (
    <div className="min-h-full">
      <UserPageHeader
        title="হেল্প ও সাপোর্ট"
        subtitle="যেকোনো সহায়তার জন্য আমাদের টিমের সাথে যোগাযোগ করুন"
        backTo="/"
      />

      <div className="-mt-4 bg-white lg:bg-transparent rounded-t-[28px] lg:rounded-none px-4 pt-5 pb-8 sm:px-6 lg:px-0 lg:mt-5 space-y-5">
        {/* Quick Contact Channels */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-white border border-[#F3D8E6] rounded-2xl p-4 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#FFEBF4] text-[#E60073] flex items-center justify-center shrink-0">
              <PhoneCall className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-[#665560]">হেল্পলাইন (সকাল ৯টা – রাত ১০টা)</p>
              <p className="text-sm font-bold text-[#1D1219] font-mono truncate">
                {platformSettings.supportPhone}
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#F3D8E6] rounded-2xl p-4 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#FFEBF4] text-[#E60073] flex items-center justify-center shrink-0">
              <Mail className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-[#665560]">ইমেইল সাপোর্ট</p>
              <p className="text-sm font-bold text-[#1D1219] truncate">
                {platformSettings.supportEmail}
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#F3D8E6] rounded-2xl p-4 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#FFEBF4] text-[#E60073] flex items-center justify-center shrink-0">
              <Headphones className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-[#665560]">গড় রেসপন্স সময়</p>
              <p className="text-sm font-bold text-[#1D1219]">৩০ মিনিটের মধ্যে</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Ticket Form */}
          <form
            onSubmit={handleSubmitTicket}
            className="lg:col-span-6 bg-white border border-[#F3D8E6] rounded-2xl p-5 space-y-4"
          >
            <h2 className="text-base font-bold text-[#1D1219] flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#E60073]" />
              <span>নতুন সাপোর্ট টিকেট খুলুন</span>
            </h2>

            <div className="space-y-1.5">
              <label htmlFor="tkt-cat" className="block text-xs font-semibold text-[#523E49]">
                বিষয়ের ধরন
              </label>
              <select
                id="tkt-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm focus:outline-none focus:border-[#E60073] focus:bg-white"
              >
                <option value="উইথড্র ও পেমেন্ট">উইথড্র ও পেমেন্ট</option>
                <option value="বিজ্ঞাপন ও সার্ভে">বিজ্ঞাপন ও সার্ভে</option>
                <option value="রেফারেল প্রোগ্রাম">রেফারেল প্রোগ্রাম</option>
                <option value="অ্যাকাউন্ট সমস্যা">অ্যাকাউন্ট সমস্যা</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="tkt-subject" className="block text-xs font-semibold text-[#523E49]">
                শিরোনাম
              </label>
              <input
                id="tkt-subject"
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="সংক্ষেপে আপনার সমস্যার শিরোনাম লিখুন"
                className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm focus:outline-none focus:border-[#E60073] focus:bg-white"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="tkt-msg" className="block text-xs font-semibold text-[#523E49]">
                বিস্তারিত বার্তা
              </label>
              <textarea
                id="tkt-msg"
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="সমস্যার বিস্তারিত ও প্রয়োজনীয় রেফারেন্স নম্বর লিখুন..."
                className="w-full p-3.5 rounded-xl border border-[#EAD0DE] bg-[#FDF9FB] text-sm focus:outline-none focus:border-[#E60073] focus:bg-white resize-none"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[46px] rounded-xl brand-gradient hover:brightness-105 text-white text-sm font-bold inline-flex items-center justify-center gap-2"
            >
              <Send className="w-4 h-4" />
              <span>টিকেট জমা দিন</span>
            </button>
          </form>

          {/* Tickets History + FAQs */}
          <div className="lg:col-span-6 space-y-5">
            <section className="bg-white border border-[#F3D8E6] rounded-2xl p-5 space-y-3">
              <h2 className="text-base font-bold text-[#1D1219]">আমার সাপোর্ট টিকেটসমূহ</h2>
              <div className="space-y-3">
                {tickets.map((tkt) => (
                  <div
                    key={tkt.id}
                    className="border border-[#F3DFE9] rounded-xl p-3.5 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-bold text-[#1D1219] leading-snug">{tkt.subject}</p>
                      <StatusLabel status={tkt.status} />
                    </div>
                    <p className="text-xs text-[#7A6873]">
                      <span className="font-mono">{tkt.id}</span> · {tkt.category} · {tkt.createdAt}
                    </p>
                    {tkt.reply && (
                      <p className="text-xs text-[#4C3B45] bg-[#FFF5FA] rounded-lg p-2.5 mt-1">
                        উত্তর: {tkt.reply}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>

            <section className="bg-white border border-[#F3D8E6] rounded-2xl p-5 space-y-2.5">
              <h2 className="text-base font-bold text-[#1D1219]">সাধারণ প্রশ্নোত্তর (FAQ)</h2>
              <div className="divide-y divide-[#F6E3ED]">
                {SUPPORT_FAQS.map((faq) => {
                  const isOpen = openFaq === faq.id;
                  return (
                    <div key={faq.id} className="py-2.5 first:pt-1 last:pb-0">
                      <button
                        type="button"
                        onClick={() => setOpenFaq(isOpen ? null : faq.id)}
                        className="w-full flex items-center justify-between gap-3 text-left py-1 text-sm font-semibold text-[#1D1219] hover:text-[#E60073]"
                      >
                        <span>{faq.question}</span>
                        <ChevronDown
                          className={cn(
                            'w-4 h-4 shrink-0 text-[#8A7582] transition-transform',
                            isOpen && 'rotate-180 text-[#E60073]'
                          )}
                        />
                      </button>
                      {isOpen && (
                        <p className="text-xs sm:text-sm text-[#665560] mt-1.5 leading-relaxed pb-1">
                          {faq.answer}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
