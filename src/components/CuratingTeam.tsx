import { motion } from "framer-motion";
import { CldPicture } from "@/components/ui/CldPicture";
import { useInView } from "framer-motion";
import { useRef, useState, type ReactNode } from "react";
import { scrollToSection } from "@/lib/scrollToSection";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Search, Linkedin } from "lucide-react";
import { cloudinaryUrl } from "@/lib/cloudinary";
import { usePublicLanguage } from "@/contexts/PublicLanguageContext";

const cyrilleDelvalImg = cloudinaryUrl("IMG_2542_1_kc4fvs", { width: 800, quality: "auto", crop: "fill" });
const elsaLemarignierImg = cloudinaryUrl("v1790667442/WhatsApp_Image_2026-09-29_at_3.36.14_PM_cp9gae", { width: 800, quality: "auto", crop: "fill" });

export const curatingTeam: { id: number; name: string; role: string; roleZh: string; roleFr: string; roleId: string; image: string; bio: ReactNode; bioZh: ReactNode; bioFr: ReactNode; bioId: ReactNode; linkedin: string }[] = [
  {
    id: 1,
    name: "Cyrille Delval",
    role: "Co-Founder and CEO",
    roleFr: "Co-fondateur et directeur général",
    roleId: "Salah Satu Pendiri dan CEO",
    roleZh: "联合创始人兼首席执行官",
    image: cyrilleDelvalImg,
    bio: "Whilst juggling a demanding investment banking career in NYC and London over the course of 15 years, Cyrille majored in History of Art at the renown Birkbeck College, University of London. This lead him to a serial entrepreneurship life where business and passion mingle. As Affluency co-founder, Cyrille leads Maison Affluency's development in Southeast Asia and the Middle East, sharing his passion for exceptional craftsmanship and unique design pieces.",
    bioZh: "在纽约与伦敦投身竞争激烈的投资银行业长达 15 年之余，Cyrille 在伦敦大学伯贝克学院（Birkbeck College, University of London）主修艺术史。这段经历引领他走上连续创业之路，将商业远见与艺术热忱融为一体。作为 Affluency 联合创始人，Cyrille 主导 Maison Affluency 在东南亚及中东地区的业务拓展，倾心分享其对非凡匠心工艺与独特设计臻品的热爱。",
    bioFr: "Tout en menant une carrière exigeante de quinze ans dans la banque d’investissement à New York et à Londres, Cyrille a étudié l’histoire de l’art au Birkbeck College, University of London. Ce parcours l’a conduit à une vie d’entrepreneur, où affaires et passion se rejoignent. Co-fondateur d’Affluency, Cyrille dirige le développement de Maison Affluency en Asie du Sud-Est et au Moyen-Orient, partageant sa passion pour les savoir-faire exceptionnels et les pièces de design singulières.",
    bioId: "Sembari menjalani karier yang menuntut di bidang perbankan investasi di New York dan London selama 15 tahun, Cyrille menempuh studi Sejarah Seni di Birkbeck College, University of London yang ternama. Perjalanan ini membawanya menjadi wirausahawan berantai, tempat bisnis dan passion berpadu. Sebagai salah satu pendiri Affluency, Cyrille memimpin pengembangan Maison Affluency di Asia Tenggara dan Timur Tengah, seraya berbagi kecintaannya pada keahlian kriya yang luar biasa dan karya desain yang unik.",
    linkedin: "https://www.linkedin.com/in/cyrilledelval/",
  },
  {
    id: 2,
    name: "Elsa Lemarignier",
    role: "Co-Founder and CPO",
    roleFr: "Co-fondatrice et directrice des produits",
    roleId: "Salah Satu Pendiri dan CPO",
    roleZh: "联合创始人兼首席产品官",
    image: elsaLemarignierImg,
    bio: (
      <>
        After attending the Ecole du Louvre, Elsa opened her gallery in Paris Carré Rive Gauche where she curated a unique design collection with prominent designers such as Ron Arad, whose comprehensive monograph <em className="font-bold italic">Ron Arad Architecture: Projects & Realisations</em> she co-authored and contributed to. As Affluency co-founder, her mission is to seek out and select exceptional design, art and collectible pieces around the world, showcasing exceptional craftsmanship.
      </>
    ),
    bioZh: (
      <>
        毕业于卢浮宫学院（Ecole du Louvre）后，Elsa 在巴黎左岸（Carré Rive Gauche）创办了自己的画廊，与 Ron Arad 等著名设计师合作策展独树一帜的设计收藏，并参与合著其权威专著 <em className="font-bold italic">Ron Arad Architecture: Projects &amp; Realisations</em>。作为 Affluency 联合创始人，她的使命是放眼全球，发掘并甄选卓越的设计、艺术与收藏级作品，呈现非凡的匠人造诣。
      </>
    ),
    bioFr: <>Après avoir étudié à l’Ecole du Louvre, Elsa a ouvert sa galerie à Paris, au Carré Rive Gauche, où elle a constitué une collection de design singulière avec des designers de renom tels que Ron Arad. Elle a notamment co-écrit et contribué à sa monographie <em className="font-bold italic">Ron Arad Architecture: Projects &amp; Realisations</em>. Co-fondatrice d’Affluency, elle a pour mission de découvrir et de sélectionner à travers le monde des pièces exceptionnelles de design, d’art et de collection, mettant à l’honneur des savoir-faire remarquables.</>,
    bioId: <>Setelah menempuh pendidikan di Ecole du Louvre, Elsa membuka galerinya di Paris, Carré Rive Gauche, tempat ia mengkurasi koleksi desain yang unik bersama desainer terkemuka seperti Ron Arad, yang monografi komprehensifnya <em className="font-bold italic">Ron Arad Architecture: Projects &amp; Realisations</em> turut ia tulis dan kontribusikan. Sebagai salah satu pendiri Affluency, misinya adalah mencari dan memilih karya desain, seni, dan koleksi yang istimewa dari seluruh dunia, dengan menampilkan keahlian kriya yang luar biasa.</>,
    linkedin: "https://www.linkedin.com/in/elsa-lemarignier-4b50b119/",
  },
];

const CuratingTeam = () => {
  const { language, t } = usePublicLanguage();
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, amount: 0.2 });
  const [selectedMember, setSelectedMember] = useState<typeof curatingTeam[0] | null>(null);

  return (
    <motion.div
      id="curating-team"
      ref={ref}
      initial={{ opacity: 0, y: 30 }}
      animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 30 }}
      transition={{ duration: 0.8, delay: 0.2 }}
      className="mt-0 pt-4 md:pt-6 pb-12 md:pb-16 px-4 md:px-12 scroll-header-offset bg-white"
    >
      <div className="flex flex-col md:flex-row items-center justify-center gap-6 md:gap-12">
        <div className="text-center md:text-left">
          <h3 className="font-display text-2xl md:text-3xl text-primary mb-2">
            {t("The Curating Team")}
          </h3>
          <p className="text-muted-foreground font-body italic">
            {t("The heart and soul of the gallery and designers selection")}
          </p>
        </div>

        <div className="flex items-start gap-6 md:gap-10">
        {curatingTeam.map((member, index) => (
          <motion.div
            key={member.id}
            initial={{ opacity: 0, y: 20 }}
            animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
            transition={{ duration: 0.6, delay: 0.3 + index * 0.1 }}
            className="text-center"
          >
            <Dialog>
              <DialogTrigger asChild>
                <div className="relative cursor-pointer group mb-4">
                  <button 
                    className="relative aspect-square rounded-full overflow-hidden bg-primary/5 border border-primary/20 w-24 h-24 md:w-32 md:h-32 transition-transform duration-300 group-hover:scale-105 group-hover:border-primary/30 focus:outline-hidden focus:ring-2 focus:ring-primary/20"
                    aria-label={language === "fr" ? `Voir le profil de ${member.name}` : language === "id" ? `Lihat profil ${member.name}` : `View ${member.name}'s profile`}
                    onClick={() => setSelectedMember(member)}
                  >
                    {member.image ? (
                      <CldPicture
                        src={member.image}
                        alt={member.name}
                        className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-primary/30">
                        <svg
                          className="w-12 h-12 md:w-16 md:h-16"
                          fill="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                        </svg>
                      </div>
                    )}
                  </button>
                  {/* French flag badge at bottom-left corner */}
                  <div className="absolute bottom-1 left-1 md:bottom-0 md:left-0 w-6 h-6 md:w-7 md:h-7 rounded-full overflow-hidden shadow-md border-2 border-background" aria-label="French">
                    <svg viewBox="0 0 3 2" className="w-full h-full" aria-hidden="true">
                      <rect x="0" y="0" width="1" height="2" fill="#002395" />
                      <rect x="1" y="0" width="1" height="2" fill="#FFFFFF" />
                      <rect x="2" y="0" width="1" height="2" fill="#ED2939" />
                    </svg>
                  </div>
                  {/* Magnifying glass icon at bottom-right corner */}
                  <div className="absolute bottom-1 right-1 md:bottom-0 md:right-0 bg-background/90 p-1.5 rounded-full shadow-md text-primary/70 group-hover:text-primary transition-colors duration-300" aria-hidden="true">
                    <Search className="w-3.5 h-3.5 md:w-4 md:h-4" aria-hidden="true" />
                  </div>
                </div>
              </DialogTrigger>
              <DialogContent className="max-w-md p-0 overflow-hidden rounded-xl bg-background border-primary/20 [&>button]:absolute [&>button]:top-3 [&>button]:left-3 md:[&>button]:left-auto md:[&>button]:right-3 [&>button]:z-50 [&>button]:bg-background/80 [&>button]:backdrop-blur-sm [&>button]:rounded-full [&>button]:w-9 [&>button]:h-9 [&>button]:flex [&>button]:items-center [&>button]:justify-center [&>button]:shadow-md [&>button]:border [&>button]:border-primary/20 [&>button]:text-foreground">
                <div className="flex flex-col items-center p-6 pt-14">
                  {member.image ? (
                    <div className="w-48 h-48 md:w-64 md:h-64 rounded-full overflow-hidden mb-6 border-2 border-primary/20">
                      <CldPicture
                        src={member.image}
                        alt={member.name}
                        className="w-full h-full object-cover" />
                    </div>
                  ) : (
                    <div className="w-48 h-48 md:w-64 md:h-64 rounded-full overflow-hidden mb-6 bg-primary/5 border-2 border-primary/20 flex items-center justify-center">
                      <svg
                        className="w-24 h-24 text-primary/30"
                        fill="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                      </svg>
                    </div>
                  )}
                  <div className="flex items-center gap-4 mb-1">
                    <h4 className="font-display text-xl md:text-2xl text-primary">
                      {member.name}
                    </h4>
                    {member.linkedin && (
                      <a
                        href={member.linkedin}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#0077B5] hover:text-[#005582] transition-colors duration-300"
                        onClick={(e) => e.stopPropagation()}
                        aria-label={`${member.name} on LinkedIn`}
                      >
                        <Linkedin className="w-5 h-5" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                  <p className="text-sm md:text-base text-muted-foreground font-body mb-4">
                    {language === "zh-CN" ? member.roleZh : language === "fr" ? member.roleFr : language === "id" ? member.roleId : member.role}
                  </p>
                  <p className="text-sm text-muted-foreground font-body text-justify max-w-sm">
                    {language === "zh-CN" ? member.bioZh : language === "fr" ? member.bioFr : language === "id" ? member.bioId : member.bio}
                  </p>
                </div>
              </DialogContent>
            </Dialog>
            <h4 className="font-display text-base md:text-lg text-primary font-semibold mt-2">
              {member.name}
            </h4>
            <p className="text-sm md:text-base text-foreground/80 font-body tracking-wide uppercase">
              {language === "zh-CN" ? member.roleZh : language === "fr" ? member.roleFr : language === "id" ? member.roleId : member.role}
            </p>
          </motion.div>
        ))}
        </div>
      </div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={isInView ? { opacity: 1 } : { opacity: 0 }}
        transition={{ duration: 0.6, delay: 0.5 }}
        className="mt-14 text-center"
      >
        <button
          onClick={() => scrollToSection("overview")}
          className="flex flex-col items-center gap-3 cursor-pointer group mx-auto"
        >
          <motion.div
            className="h-10 w-[1px] bg-gradient-to-t from-[hsl(var(--gold))]/50 to-transparent"
            animate={{ y: [0, -5, 0] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
          />
          <span className="font-body text-sm bg-white px-6 py-2 rounded-full border border-[hsl(var(--gold))] shadow-[0_0_0_1px_hsl(var(--gold)/0.3)] group-hover:shadow-[0_0_0_2px_hsl(var(--gold)/0.5)] text-foreground transition-all duration-300">
            {t("Back to Gallery")}
          </span>
        </button>
      </motion.div>
    </motion.div>
  );
};

export default CuratingTeam;
