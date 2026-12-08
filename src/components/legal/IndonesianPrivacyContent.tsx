import DataRightsRequest from "@/components/privacy/DataRightsRequest";

/** Indonesian legal copy; English remains the authoritative text. */
const IndonesianPrivacyContent = () => (
<div className="space-y-10 font-body text-sm leading-relaxed text-muted-foreground">
              <section>
                <h2 className="font-display text-lg text-foreground mb-3">1. Gambaran Umum & Arsitektur Data</h2>
                <p className="mb-3">
                  Di Maison Affluency, kami berkomitmen untuk mengelola data pribadi dan korporat Anda dengan transparansi penuh. Kebijakan ini menguraikan bagaimana kami mengumpulkan, memproses, dan melindungi informasi Anda di seluruh situs web publik kami, aplikasi mandiri PWA premium kami, dan ruang kerja bisnis khusus <code className="px-1.5 py-0.5 bg-muted rounded text-xs">/trade/*</code> kami.
                </p>
                <p>
                  Sebagai entitas yang berkantor pusat di Singapura yang melayani klien global, kami beroperasi berdasarkan <strong className="text-foreground">model Nol-Persetujuan-Awal (Zero-Pre-Consent)</strong> yang ketat. Kecuali untuk statistik kunjungan dasar bebas-cookie yang dijelaskan di bawah ini, tidak ada piksel pelacakan non-esensial, analitik, atau skrip perilaku pihak ketiga yang akan dijalankan di dalam peramban atau perangkat Anda sampai Anda memberikan persetujuan eksplisit dan afirmatif melalui pusat pengelolaan preferensi kami.
                </p>
              </section>

              <section>
                <h2 className="font-display text-lg text-foreground mb-3">2. Infrastruktur Cookie & Pelacakan Terperinci</h2>
                <p className="mb-4">
                  Kami mengklasifikasikan token pengumpulan data otomatis kami ke dalam empat tingkatan yang berbeda. Anda dapat mengubah atau mencabut preferensi Anda kapan saja dengan mengeklik <strong className="text-foreground">Ikon Perisai Privasi</strong> permanen di sudut kiri bawah layar Anda.
                </p>

                <div className="overflow-x-auto rounded-lg border border-border">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-muted/50">
                      <tr>
                        <th className="px-4 py-3 font-display text-foreground font-medium">Kategori Cookie</th>
                        <th className="px-4 py-3 font-display text-foreground font-medium">Fungsi & Deskripsi</th>
                        <th className="px-4 py-3 font-display text-foreground font-medium">Status Standar</th>
                        <th className="px-4 py-3 font-display text-foreground font-medium">Pemroses yang Terlibat</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      <tr>
                        <td className="px-4 py-3 align-top font-medium text-foreground">Sangat Diperlukan</td>
                        <td className="px-4 py-3 align-top">Sangat penting untuk keamanan platform inti, autentikasi pengguna yang aman, dan persistensi keranjang belanja.</td>
                        <td className="px-4 py-3 align-top font-medium text-foreground">Selalu Aktif</td>
                        <td className="px-4 py-3 align-top">Supabase Auth, Stripe (Telemetri Penipuan Lanjutan)</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-3 align-top font-medium text-foreground">Fungsional</td>
                        <td className="px-4 py-3 align-top">Mengingat mata uang tampilan lokal, pilihan lokalisasi, dan preferensi sistem antarmuka pengguna (UI) dasar.</td>
                        <td className="px-4 py-3 align-top italic">Dinonaktifkan hingga disetujui</td>
                        <td className="px-4 py-3 align-top">Local Storage Framework</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-3 align-top font-medium text-foreground">Analitik</td>
                        <td className="px-4 py-3 align-top">Mengukur volume lalu lintas, alur navigasi pelanggan, dan diagnostik kecepatan halaman untuk meningkatkan pengalaman pengguna kami.</td>
                        <td className="px-4 py-3 align-top italic">Dinonaktifkan hingga disetujui</td>
                        <td className="px-4 py-3 align-top">Google Analytics 4, Hotjar</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-3 align-top font-medium text-foreground">Pemasaran & Penargetan</td>
                        <td className="px-4 py-3 align-top">Melacak kinerja kampanye dan mengontrol pengiriman pembaruan produk serta pesan yang dikurasi.</td>
                        <td className="px-4 py-3 align-top italic">Dinonaktifkan hingga disetujui</td>
                        <td className="px-4 py-3 align-top">Resend Tracking, Twilio, Meta Pixel</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <p className="mt-4 italic">
                  Catatan: Sesuai dengan GDPR UE Pasal 7(1), setiap modifikasi preferensi pelacakan Anda dicatat secara aman dalam buku besar sisi-server yang tidak dapat diubah dengan sidik jari perangkat terenkripsi, stempel waktu, dan kode versi kebijakan untuk berfungsi sebagai jejak audit kami yang mengikat secara hukum.
                </p>

                <div className="mt-6 space-y-3">
                  <h3 className="font-display text-base text-foreground">Analitik Lovable</h3>
                  <p>
                    Analitik Lovable tidak menggunakan cookie, tidak menyimpan apa pun di perangkat Anda, tidak menyimpan alamat IP, dan tidak mengidentifikasi Anda. Lovable mengumpulkan data ini untuk kami. <a href="https://lovable.dev/privacy" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Kebijakan privasi Lovable</a> menjelaskan bagaimana data tersebut dikelola.
                  </p>
                  <p>
                    Layanan ini mencatat halaman yang dikunjungi, asal pengunjung, negara, peramban, sistem operasi, dan jenis perangkat mereka, durasi kunjungan, kecepatan muat halaman, kesalahan, klik, dan peristiwa yang dikirimkan oleh situs kami. Data terperinci disimpan selama 90 hari dan ringkasan harian selama satu tahun.
                  </p>
                  <p>
                    Jika kami meminta izin terlebih dahulu, kami mencatat klik dan tindakan lainnya hanya setelah Anda menyetujuinya. Di tempat lain, kami mencatatnya hingga Anda menyatakan menolak. Jika peramban Anda mengirimkan sinyal Kontrol Privasi Global (Global Privacy Control), kami tidak akan pernah mencatatnya. Pilihan Anda disimpan di peramban Anda selama 180 hari.
                  </p>
                  <p>
                    Kami menghitung statistik kunjungan dasar untuk setiap pengunjung, apa pun yang Anda pilih pada spanduk cookie kami: halaman yang dikunjungi, waktu di halaman, kecepatan halaman, dan kesalahan. Ini tidak menggunakan cookie dan tidak mengidentifikasi Anda.
                  </p>
                </div>

                <div className="mt-6 space-y-3">
                  <h3 className="font-display text-base text-foreground">Cookie hosting</h3>
                  <p>
                    Penyedia hosting kami menetapkan satu cookie yang sangat diperlukan. Cookie ini memastikan setiap halaman yang Anda muat berasal dari versi situs yang sama. Cookie ini tidak menyimpan informasi apa pun tentang Anda dan kedaluwarsa dalam 7 hari.
                  </p>
                </div>

                <div className="mt-6 space-y-3">
                  <h3 className="font-display text-base text-foreground">Penyedia layanan lainnya</h3>
                  <p>
                    Google Analytics 4 menerima data halaman dan interaksi hanya setelah adanya persetujuan analitik. Autentikasi Google menerima rincian akun yang diperlukan saat Anda memilih masuk dengan Google. Stripe memproses data pembayaran, penagihan, dan pencegahan penipuan saat proses pembayaran (checkout). Cloudinary menghosting dan mengirimkan berkas media serta memproses permintaan teknis yang diperlukan untuk mengambilnya. Cloudflare Turnstile memproses data permintaan teknis untuk melindungi formulir dari penyalahgunaan otomatis.
                  </p>
                </div>
              </section>

              <section>
                <h2 className="font-display text-lg text-foreground mb-3">3. Pendaftaran Perdagangan & Pembatasan Anti-Penipuan</h2>
                <p className="mb-3">
                  Ketika suatu entitas korporat mengajukan permohonan untuk akses grosir melalui <strong className="text-foreground">Formulir Pendaftaran Perdagangan</strong> kami, kami menerapkan protokol verifikasi sisi-server yang ketat untuk melindungi integritas platform kami:
                </p>
                <ul className="list-disc pl-6 space-y-3">
                  <li>
                    <strong className="text-foreground">Data yang Dikumpulkan:</strong> Nama Terdaftar Korporasi, Alamat Operasional Hukum, nomor PPN (VAT) Inggris/UE, pendaftaran pajak lokal (misalnya, UEN Singapura), dan dokumen verifikasi identitas (misalnya, paspor, izin usaha perdagangan).
                  </li>
                  <li>
                    <strong className="text-foreground">Penyaringan Otomatis & Verifikasi Manusia:</strong> Berkas yang diunggah menjalani verifikasi tanda tangan biner dan pengambilan sidik jari kriptografis SHA-256 untuk mendeteksi catatan duplikat atau yang telah diubah. Sub-rutin AI menyaring metadata untuk indikasi manipulasi; namun, <strong className="text-foreground">tidak ada pengambilan keputusan otomatis yang terjadi</strong>. Semua akun disimpan secara aman dalam antrean <code className="px-1.5 py-0.5 bg-muted rounded text-xs">Pending_Human_Review</code> hingga disetujui oleh administrator.
                  </li>
                  <li>
                    <strong className="text-foreground">Jangka Waktu Penghapusan yang Ketat:</strong> Jika permohonan perdagangan ditolak oleh tim kepatuhan kami, semua dokumen verifikasi yang diunggah (paspor, izin) <strong className="text-foreground">dihapus secara permanen dan otomatis dari susunan penyimpanan cloud kami tepat setelah 14 hari</strong>. Hanya catatan keputusan historis yang dianonimkan yang akan disimpan.
                  </li>
                </ul>
              </section>

              <section>
                <h2 className="font-display text-lg text-foreground mb-3">4. Transfer Lintas Batas Internasional & Perpajakan</h2>
                <p className="mb-3">
                  Karena Maison Affluency mengelola logistik dari pusatnya di Singapura menggunakan <strong className="text-foreground">model penyelesaian Bea Masuk Dibayar (Delivered Duty Paid / DDP)</strong>, data transaksi dan alamat Anda dikelola di bawah batasan operasional khusus:
                </p>
                <ul className="list-disc pl-6 space-y-3">
                  <li>
                    <strong className="text-foreground">Pemrosesan Pihak Ketiga:</strong> Untuk menghitung pajak pembayaran lokal yang akurat hingga angka desimal, nomor PPN (VAT) atau pajak perusahaan yang Anda masukkan diverifikasi secara real-time menggunakan agregator aman yang mengakses jaringan <strong className="text-foreground">VIES UE</strong> dan <strong className="text-foreground">API HMRC Inggris</strong>.
                  </li>
                  <li>
                    <strong className="text-foreground">Data Biaya Tiba (Landed Cost):</strong> Deskripsi perincian barang dan <strong className="text-foreground">Kode Bea Cukai HS6</strong> yang cocok dikirimkan secara aman ke mitra pengangkut kami (termasuk DHL Express, FedEx, dan UPS) untuk memproses izin lintas batas dan manifes bea cukai menurut undang-undang atas nama Anda.
                  </li>
                  <li>
                    <strong className="text-foreground">Hosting Data:</strong> Arsitektur basis data kami menggunakan node global yang aman. Transfer data warga negara Eropa ke lingkungan cloud non-UE dilindungi melalui Klausul Kontraktual Standar (Standard Contractual Clauses / SCC) yang tertanam dalam kontrak tingkat layanan kami.
                  </li>
                </ul>
              </section>

              <section>
                <h2 className="font-display text-lg text-foreground mb-3">5. Retensi Data & Hak Hukum Anda</h2>
                <ul className="list-disc pl-6 space-y-3">
                  <li>
                    <strong className="text-foreground">Batas Retensi:</strong> Token saluran pemasaran dan catatan pelacakan keranjang yang ditinggalkan disimpan selama maksimal <strong className="text-foreground">180 hari</strong> sebelum kedaluwarsa otomatis. Data faktur transaksi yang telah dikonfirmasi disimpan selama jangka waktu wajib <strong className="text-foreground">7 tahun</strong> untuk memenuhi peraturan perundang-undangan perpajakan dan akuntansi perusahaan Singapura.
                  </li>
                  <li>
                    <strong className="text-foreground">Hak-Hak Anda:</strong> Terlepas dari lokasi geografis Anda, Maison Affluency memperluas hak privasi fundamental kepada semua pengguna. Anda berhak untuk meminta <strong className="text-foreground">ekspor lengkap profil data Anda</strong>, meminta <strong className="text-foreground">perbaikan informasi yang tidak akurat</strong>, atau menggunakan <strong className="text-foreground">hak penghapusan ("Hak untuk Dilupakan")</strong> untuk catatan non-pajak.
                  </li>
                </ul>
                <p className="mt-3">
                  Anda dapat mengajukan permintaan resmi di bawah ini, atau menulis kepada{" "}
                  <a href="mailto:privacy@maisonaffluency.com" className="text-primary hover:underline">privacy@maisonaffluency.com</a>. Setiap permintaan dicatat dengan batas waktu wajib 30 hari menurut undang-undang dan dijawab oleh divisi kepatuhan kami.
                </p>
                <DataRightsRequest />
              </section>
            </div>
);

export default IndonesianPrivacyContent;
