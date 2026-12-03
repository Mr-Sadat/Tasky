import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { fa, faDigits } from '../core/jalali';
import { STAGES } from '../core/logic';
import { APP_VERSION } from '../core/version';
import { IconComponent } from '../shared/ui';
import { JavanehComponent } from '../avatars/javaneh.component';

/** Help & Guide: one place that explains Tasky's features, data safety and the idea behind it. */
@Component({
  selector: 'tk-help',
  imports: [IconComponent, JavanehComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="screen">
      <header class="topbar">
        <button class="icon-btn" type="button" aria-label="بازگشت" (click)="back()"><tk-icon name="right" /></button>
        <h1 class="h1" style="flex: 1">راهنما و درباره‌ی تسکی</h1>
      </header>

      <nav class="help-toc" aria-label="بخش‌های راهنما">
        @for (s of toc; track s.id) {
          <a [href]="'#' + s.id" (click)="go($event, s.id)" class="chip"><tk-icon [name]="s.icon" [size]="15" />{{ s.t }}</a>
        }
      </nav>

      <!-- A -->
      <details class="help" id="h-backup" open>
        <summary><tk-icon name="folder" [size]="20" /><span>پشتیبان‌ها و گزارش‌ها</span></summary>
        <p>همه‌چیز تسکی روی گوشی خودت است؛ پس فایل پشتیبان تنها راه نگه داشتن اطلاعاتت است، اگر گوشی عوض شود یا برنامه پاک شود.</p>
        <h3>آیفون: یک بار پوشه بساز</h3>
        <ol>
          <li>پروفایل ← «ذخیره در پوشه‌ی Tasky» را بزن.</li>
          <li>در برگه‌ی اشتراک‌گذاری «ذخیره در فایل‌ها» (Save to Files) را انتخاب کن.</li>
          <li>«روی آیفون من» را باز کن، با آیکن پوشه‌ی بالای صفحه پوشه‌ای به نام <b dir="ltr">Tasky</b> بساز، واردش شو و «ذخیره» را بزن.</li>
          <li>برای گزارش PDF دکتر هم همین کار را بکن، ولی پوشه را <b dir="ltr">Tasky Reports</b> بنام.</li>
        </ol>
        <p class="muted">دفعه‌های بعد آیفون معمولاً همان پوشه‌ی قبلی را پیشنهاد می‌کند. برنامه‌های وب در آیفون اجازه ندارند خودشان پوشه بسازند، برای همین این یک بار کار با خودت است.</p>
        <h3>اندروید</h3>
        <p>اولین بار که پشتیبان یا گزارش می‌گیری، جایی مثل Documents را انتخاب کن؛ تسکی پوشه‌ی Tasky (یا Tasky Reports) را خودش می‌سازد و از آن به بعد مستقیم در همان ذخیره می‌کند. از پروفایل می‌توانی پوشه را عوض کنی.</p>
        <h3>پشتیبان خودکار و یادآوری</h3>
        <ul>
          <li>تسکی هر وقت اطلاعاتت عوض شود، یک نسخه داخل خودِ برنامه نگه می‌دارد (۵ نسخه‌ی آخر). این نسخه‌ها با پاک شدن برنامه از بین می‌روند.</li>
          <li>برای همین، هر چند روز یک بار (قابل تنظیم در پروفایل) یادت می‌اندازد فایل پشتیبان را در پوشه‌ی Tasky ذخیره کنی.</li>
          <li>برای برگرداندن: پروفایل ← «بازیابی از فایل» و انتخاب فایل پشتیبان.</li>
        </ul>
      </details>

      <!-- B -->
      <details class="help" id="h-grow">
        <summary><tk-icon name="star" [size]="20" /><span>دانه، جوانه، درخت: پیشرفت تو</span></summary>
        <div class="row" style="gap: 12px; align-items: center">
          <tk-javaneh [stage]="2" mood="happy" [size]="76" [autoTime]="false" />
          <p style="margin: 0">این جوانه است؛ همراه کوچک تو. هر کاری که انجام می‌دهی، کمی بزرگ‌ترش می‌کند.</p>
        </div>
        <div class="stage-row" role="list">
          @for (s of stages; track s.title) {
            <div role="listitem" class="stage"><b>{{ s.title }}</b><span>{{ s.min ? fa(s.min) + ' کار' : 'شروع' }}</span></div>
          }
        </div>
        <ul>
          <li><b>رشد:</b> عدد زیر هر مرحله، تعداد کل کارهای انجام‌شده است. هیچ‌وقت عقب نمی‌روی؛ چیزی که رشد کرد، می‌ماند.</li>
          <li><b>روزهای پیاپی:</b> هر روز که حتی یک کار انجام بدهی، زنجیره‌ات یک روز بلندتر می‌شود. اگر یک روز جا بماند، زنجیره از نو شروع می‌شود؛ ولی درختت سر جایش است.</li>
          <li><b>حال جوانه:</b> وقتی کار تمام می‌کنی جشن می‌گیرد، شب‌ها خواب‌آلود است و روزهای خاص (نوروز، یلدا، زمستان) لباس همان فصل را می‌پوشد.</li>
          <li><b>چرا؟</b> عادت‌ها با قدم‌های کوچک و پیوسته ساخته می‌شوند. دیدن رشد جوانه یادت می‌اندازد که هر کار کوچک هم حساب است.</li>
        </ul>
      </details>

      <!-- C -->
      <details class="help" id="h-tips">
        <summary><tk-icon name="check" [size]="20" /><span>نکته‌های مدیریت کارها</span></summary>
        <ul>
          <li><b>افزودن سریع:</b> در کادر عنوان بنویس «جلسه فردا ساعت ۱۰ به مدت ۱ ساعت»؛ روز، ساعت و مدت خودکار پر می‌شوند.</li>
          <li><b>دسته‌ها:</b> هر کار را در یک دسته بگذار تا در داشبورد ببینی وقتت کجا می‌رود. با آیکن مداد کنار آخرین دسته، دسته‌ی خودت را بساز.</li>
          <li><b>کارهای کوچک:</b> برای کارهای ۵ و ۱۰ دقیقه‌ای هم مدت آماده هست؛ کارهای بزرگ را به چند کار کوچک‌تر بشکن.</li>
          <li><b>کشیدن کارت:</b> کارت کار را به راست بکش یعنی انجام شد، به چپ یعنی برود فردا.</li>
          <li><b>عقب افتادی؟</b> اشکالی ندارد؛ با «همه به فردا» برنامه را از نو بچین.</li>
          <li><b>کارهای تکراری:</b> هنگام ساختن کار، تکرار روزانه، روزهای کاری یا هفتگی را انتخاب کن.</li>
          <li><b>زنگوله:</b> زنگوله‌ی رنگی یعنی هنوز به تقویم گوشی اضافه نشده؛ بزن تا با هشدار اضافه شود. زنگوله‌ی خاکستری با تیک یعنی در تقویم هست. منوی ⋯ برای ویرایش، حذف، انتقال و فرستادن است.</li>
          <li><b>کار مشترک:</b> با آیکن ارسال در صفحه‌ی امروز، کارها را علامت بزن و برای همسر، همکار یا دوستت بفرست؛ او در تسکی خودش «دریافت کارها» را می‌زند.</li>
          <li><b>داشبورد:</b> درصد انجام، کارهای هر روز و سهم زمان هر دسته را نشان می‌دهد؛ هفته‌ای یک بار نگاهش کن.</li>
        </ul>
      </details>

      <!-- D -->
      <details class="help" id="h-privacy">
        <summary><tk-icon name="lock" [size]="20" /><span>حریم خصوصی و امنیت اطلاعات</span></summary>
        <ul>
          <li><b>همه‌چیز روی گوشی خودت است.</b> کارها، اطلاعات چرخه، یادداشت‌ها و تنظیمات فقط در حافظه‌ی همین گوشی ذخیره می‌شوند.</li>
          <li><b>تسکی سرور و حساب کاربری ندارد.</b> اطلاعاتت به هیچ جا فرستاده نمی‌شود؛ پس هیچ‌کس، حتی سازنده‌ی تسکی، به آن دسترسی ندارد.</li>
          <li>تنها چیزهایی که تسکی از اینترنت می‌گیرد، فایل‌های عمومی خودش است: نسخه‌ی تازه‌ی برنامه، مناسبت‌های تقویم و جمله‌ها. در این کار هیچ اطلاعاتی از تو فرستاده نمی‌شود.</li>
          <li>اطلاعاتت فقط وقتی از گوشی بیرون می‌رود که خودت فایل پشتیبان، گزارش PDF، تصویر استوری یا فایل کارها را ذخیره یا برای کسی بفرستی؛ هر کس آن فایل را داشته باشد، می‌تواند محتوایش را ببیند.</li>
          <li><b>رمز ۴ رقمی</b> جلوی باز کردن برنامه را می‌گیرد، اما اطلاعات را رمزگذاری نمی‌کند. اگر رمز را فراموش کنی، با فایل پشتیبان برمی‌گردی (فایل پشتیبان رمز را با خودش ندارد).</li>
          <li>اگر برنامه را از گوشی پاک کنی، اطلاعات هم پاک می‌شود؛ پشتیبان را فراموش نکن.</li>
        </ul>
      </details>

      <!-- E -->
      <details class="help" id="h-about">
        <summary><tk-icon name="heart" [size]="20" /><span>درباره‌ی تسکی</span></summary>
        <p>تسکی را <b>احمد</b> ساخته است؛ با این فکر که یک برنامه‌ی کارها لازم نیست سرد و خشک باشد.</p>
        <p>بیشتر ما روزهای شلوغی داریم و آخر روز، به‌جای دیدن کارهایی که انجام داده‌ایم، فقط چیزهایی را می‌بینیم که جا مانده. تسکی می‌خواهد این نگاه را کمی مهربان‌تر کند: کارهای کوچک را ببیند، برایشان خوشحال شود و یادت بیندازد که مراقبت از خودت هم جزو کارهای مهم هر روز است.</p>
        <p>برای همین تسکی جوانه‌ای دارد که با تو رشد می‌کند، جمله‌هایی که حالت را بهتر کنند، و برای خانم‌ها حالت پریود که بدنشان را بهتر بشناسند و با خودشان مهربان‌تر باشند. همه‌ی این‌ها بدون حساب کاربری، بدون تبلیغ و فقط روی گوشی خودت.</p>
        <p>امید احمد این است که تسکی برایت یک همراه آرام باشد؛ نه یک فهرست بلند که نگرانت کند، بلکه جایی که هر روز کمی سبک‌تر و راضی‌تر از قبل تمامش کنی.</p>
      </details>

      <!-- F -->
      <details class="help" id="h-general">
        <summary><tk-icon name="info" [size]="20" /><span>راهنمای عمومی</span></summary>
        <ul>
          <li><b>نصب روی صفحه‌ی اصلی:</b> در سافاری آیفون، دکمه‌ی اشتراک ← «Add to Home Screen». تسکی بعد از آن بدون اینترنت هم کار می‌کند.</li>
          <li><b>به‌روزرسانی:</b> وقتی نسخه‌ی تازه آماده باشد، بالای صفحه خبر می‌دهد؛ تغییرات را ببین و «به‌روزرسانی» را بزن. اگر به‌روزرسانی روی اطلاعات اثر بگذارد، اول پشتیبان می‌خواهد.</li>
          <li><b>هشدار کارها:</b> هشدار با تقویم گوشی زنگ می‌زند. هشدار تقویم یک صدای اعلان است؛ کلید بی‌صدا یا حالت تمرکز (Focus) آن را بی‌صدا می‌کند. خودِ تسکی فقط وقتی باز است زنگ می‌زند.</li>
          <li><b>حالت پریود:</b> برای خانم‌ها، با کلید بالای صفحه. ثبت روزانه، فازهای چرخه، پیش‌بینی پریود بعدی و گزارش PDF برای پزشک.</li>
          <li><b>مناسبت‌ها:</b> تعطیلی‌ها و مناسبت‌ها در تقویم دیده می‌شوند؛ تولد و سالگرد عزیزانت را از پروفایل اضافه کن تا چند روز قبل یادت بیندازد.</li>
          <li><b>نگهداری اطلاعات:</b> کارهای قدیمی‌تر از ۳۰ روز پاک می‌شوند و فقط خلاصه‌ی ماهانه‌شان می‌ماند. از چرخه‌ها، ۶ چرخه‌ی آخر نگه داشته می‌شود.</li>
          <li><b>استوری پیشرفت:</b> از صفحه‌ی امروز یا داشبورد، «اشتراک پیشرفت من» تصویر زیبایی از آمار امروز یا هفته می‌سازد؛ نام کارهایت در آن نمی‌آید.</li>
        </ul>
      </details>

      <div class="center muted" style="padding: 8px 0 4px">نسخه‌ی {{ faDigits(version) }}</div>
    </div>
  `,
  styles: `
    .help-toc { display: flex; gap: 6px; overflow-x: auto; padding-bottom: 4px; scrollbar-width: none; }
    .help-toc .chip { flex: none; text-decoration: none; }
    .help { background: var(--surface); border-radius: 18px; padding: 4px 16px; scroll-margin-top: 12px; }
    .help summary { display: flex; align-items: center; gap: 10px; padding: 12px 0; font-weight: 800; font-size: 15.5px; cursor: pointer; list-style: none; color: var(--text); }
    .help summary::-webkit-details-marker { display: none; }
    .help summary tk-icon { color: var(--accent); }
    .help summary::after { content: '⌄'; margin-inline-start: auto; color: var(--muted); transition: transform .2s; }
    .help[open] summary::after { transform: rotate(180deg); }
    .help p, .help li { font-size: 14px; line-height: 2; color: var(--sub); }
    .help p { margin: 0 0 10px; }
    .help h3 { font-size: 14px; margin: 12px 0 4px; color: var(--text); }
    .help ul, .help ol { margin: 0 0 12px; padding-inline-start: 20px; }
    .help b { color: var(--text); }
    .stage-row { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; margin: 12px 0; }
    .stage { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 8px 2px; border-radius: 12px; background: var(--surface-2); font-size: 12px; color: var(--sub); }
    .stage b { font-size: 13px; }
  `,
})
export class HelpComponent {
  private router = inject(Router);
  readonly fa = fa;
  readonly faDigits = faDigits;
  readonly version = APP_VERSION;
  readonly stages = STAGES;
  readonly toc = [
    { id: 'h-backup', t: 'پشتیبان', icon: 'folder' },
    { id: 'h-grow', t: 'رشد جوانه', icon: 'star' },
    { id: 'h-tips', t: 'نکته‌ها', icon: 'check' },
    { id: 'h-privacy', t: 'حریم خصوصی', icon: 'lock' },
    { id: 'h-about', t: 'درباره', icon: 'heart' },
    { id: 'h-general', t: 'عمومی', icon: 'info' },
  ];

  go(e: Event, id: string): void {
    e.preventDefault(); // hash routing: don't change the URL
    const el = document.getElementById(id) as HTMLDetailsElement | null;
    if (!el) return;
    el.open = true;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  back(): void {
    if (history.length > 1) history.back();
    else this.router.navigateByUrl('/today');
  }
}
