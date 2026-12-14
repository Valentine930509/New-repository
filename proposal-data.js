/**
 * PROPOSAL CONTENT SSOT（互動式提案內容資料單一來源）
 * 規範依據：AGENTS.md ＆ interactive-proposal skill
 * - 嚴禁包含 HTML 字串、CSS 樣式或 DOM 操作
 * - 全面使用道地臺灣白話文、精簡短句以適配黃金比例字級（1.618）
 * - 來源：12/23（三）聖誕與新年音樂分享會 Proposal（日音四甲 A112054001 余秉錡）
 */
(function () {
  "use strict";

  const PROPOSAL_DATA = {
    meta: {
      pageTitle: "火炬、風笛與五聲音階 — 12/23 聖誕與新年音樂分享會 Proposal",
      description:
        "音樂欣賞｜歲末加分活動提案：深入探索蘇格蘭 Hogmanay 跨年慶典與音樂文化（主講：日音四甲 A112054001 余秉錡，共計 7 分鐘）。",
      updatedAt: "2026.12.23",
      copyright: "12/23（三）聖誕與新年音樂分享會 Proposal｜日音四甲 A112054001 余秉錡",
      architectureNote: "音樂欣賞 · 歲末加分活動提案 · Golden Ratio (1.618)"
    },

    ui: {
      skipToContent: "跳至主要內容",
      heroMetaCard: {
        leftLabel: "PROPOSAL INFO",
        rightLabel: "12/23（三）"
      },
      marqueeLabel: "KEY MOTIFS",
      qaLabels: {
        frontFoot: "FRONT · 現場提問",
        frontAction: "點擊翻面 ↻",
        backHeader: "SPEAKER BRIEF",
        backFoot: "BACK · 回應重點",
        backAction: "翻回提問 ↺",
        toolbarHint: "點擊卡片 3D 翻面，或按右側一次展開"
      },
      navItems: [
        { id: "highlights-section", code: "01", label: "亮點" },
        { id: "role-fit-section", code: "02", label: "切入點" },
        { id: "cases-section", code: "03", label: "核心內容" },
        { id: "experience-section", code: "04", label: "七分流程" },
        { id: "skills-section", code: "05", label: "賞析元素" },
        { id: "credentials-section", code: "06", label: "器材資訊" },
        { id: "faq-section", code: "07", label: "Q&A" }
      ],
      themeToggle: {
        toDarkLabel: "切換為深色模式",
        toLightLabel: "切換為淺色模式",
        darkText: "DARK",
        lightText: "LIGHT"
      },
      lookingForLabels: {
        sectionTag: "PROPOSAL OVERVIEW · 音樂欣賞 歲末加分活動",
        roleLabel: "活動場次與類別",
        focusLabel: "兩大音樂核心",
        modeLabel: "場地與器材需求"
      },
      sections: {
        highlights: {
          code: "01",
          title: "提案亮點",
          subtitle: "7 分鐘精準節奏，串聯歷史、音檔賞析與午夜合唱"
        },
        roleFit: {
          code: "02",
          title: "專題切入點",
          subtitle: "從三個好奇點切入，兼顧故事性與音樂深度",
          targetBadge: "專題介紹 · 世界各地新年慶祝與音樂文化",
          painLabel: "CURIOSITY · 常見疑問",
          bridgeLabel: "↓ 本專題解析"
        },
        cases: {
          code: "03",
          title: "三大核心篇章",
          subtitle: "可切換「文化賞析」或「音樂理論」雙視角閱讀",
          allFilter: "全部篇章",
          perspectiveLabel: "PERSPECTIVE",
          perspectives: {
            ux: {
              id: "ux",
              label: "文化與賞析視角",
              badge: "CULTURE",
              statusText: "文化與賞析視角：聚焦歷史脈絡、慶典畫面與跨文化共鳴。"
            },
            business: {
              id: "business",
              label: "音樂理論與結構視角",
              badge: "MUSICOLOGY",
              statusText: "音樂理論視角：聚焦持續低音管、舞曲配器、五聲音階與弱起拍。"
            }
          },
          parLabels: {
            ux: {
              problem: "CONTEXT · 文化疑問",
              action: "PRESENTATION · 現場呈現",
              result: "TAKEAWAY · 聽覺記憶"
            },
            business: {
              problem: "FOCUS · 結構觀察",
              action: "ANALYSIS · 樂理拆解",
              result: "INSIGHT · 音樂功能"
            }
          }
        },
        experience: {
          code: "04",
          title: "7 分鐘流程配置",
          subtitle: "4 段精準控時，流暢銜接講解與音檔播放",
          allFilter: "全部階段"
        },
        skills: {
          code: "05",
          title: "現場賞析元素",
          subtitle: "簡報、音檔對比與樂理圖解三軌並行",
          appliedAtLabel: "對應章節",
          evidenceLabel: "呈現方式"
        },
        credentials: {
          code: "06",
          title: "基本資訊與器材清單",
          subtitle: "主講人員、報名類別與現場設備確認",
          educationHeading: "主講與報名",
          certHeading: "場地與器材"
        },
        faq: {
          code: "07",
          title: "現場 Q&A 速查",
          subtitle: "歷史、樂理與場控重點提前整理"
        }
      }
    },

    profile: {
      name: "火炬、風笛與五聲音階",
      englishName: "Hogmanay",
      role: "深入探索蘇格蘭 Hogmanay 跨年慶典與音樂文化｜12/23（三）分享會提案",
      domains: ["專題介紹", "蘇格蘭 Hogmanay", "高地風笛", "Auld Lang Syne"],
      location: "12/23（三）音樂欣賞",
      experienceYears: "7 MIN TALK",
      summary:
        "從長老教會壓抑聖誕節至 1958 年的歷史談起，走進蘇格蘭火祭與 First-footing 跨年習俗；現場賞析高地風笛持續低音管與 Ceilidh 舞曲，剖析《友誼地久天長》五聲音階與弱起拍，最後連結臺灣〈驪歌〉，感受由狂歡轉向溫馨的跨年魅力。",
      contacts: [
        {
          label: "主講／主演出者",
          display: "日音四甲 A112054001 余秉錡",
          href: "#credentials-section",
          external: false
        },
        {
          label: "協助演出人員",
          display: "無",
          href: "#credentials-section",
          external: false
        },
        {
          label: "報名類別",
          display: "專題介紹（世界新年與音樂文化）",
          href: "#cases-section",
          external: false
        },
        {
          label: "預計時長",
          display: "共計 7 分鐘（4 段）",
          href: "#experience-section",
          external: false
        }
      ]
    },

    lookingFor: {
      status: "READY · 12/23",
      targetRole: "12/23（三）聖誕與新年音樂分享會｜專題介紹",
      focusAreas: "高地風笛與 Ceilidh 音檔賞析 ×《友誼地久天長》五聲音階與弱起拍",
      workMode: "投影設備、麥克風、教室音響／音檔播放（自備簡報與隨身碟／筆電）；不需鋼琴"
    },

    highlights: [
      {
        id: "hl-01",
        metric: "7 min",
        label: "報告總時長",
        detail: "1:30 / 2:15 / 2:45 / 0:30 四段精準控時。",
        context: "12/23（三）分享會"
      },
      {
        id: "hl-02",
        metric: "1958",
        label: "聖誕節成公眾假日",
        detail: "長老教會長期壓抑聖誕節，節慶能量全面轉往跨年。",
        context: "歷史成因"
      },
      {
        id: "hl-03",
        metric: "4 段",
        label: "起承轉合結構",
        detail: "歷史習俗、街頭舞會、午夜合唱，連結臺灣〈驪歌〉。",
        context: "由狂歡轉向溫馨"
      }
    ],

    roleFitMatches: [
      {
        id: "rf-01",
        code: "ANGLE 01",
        painTitle: "歐美冬季都以聖誕節為主角？",
        painDetail: "蘇格蘭宗教改革後長期壓抑聖誕節，直到 1958 年才恢復公眾假日。",
        company: "PART 01 · 歷史與習俗（1:30）",
        evidence: "快速拆解歷史轉折，介紹驅寒火祭與「First-footing」迎福習俗。",
        proofMetrics: ["1958 年", "火祭傳統", "First-footing"]
      },
      {
        id: "rf-02",
        code: "ANGLE 02",
        painTitle: "傳統樂器光用講的太抽象？",
        painDetail: "戶外遊行與室內舞會的聲響差異，唯有實際聆聽最有感。",
        company: "PART 02 · 街頭與舞會（2:15）",
        evidence: "現場播放音檔，對比高地風笛持續低音管與 Ceilidh 小提琴、手風琴律動。",
        proofMetrics: ["持續低音管", "Ceilidh 舞曲", "音檔對比"]
      },
      {
        id: "rf-03",
        code: "ANGLE 03",
        painTitle: "熟悉〈驪歌〉，卻少知跨年原貌",
        painDetail: "《友誼地久天長》在蘇格蘭是跨年午夜全場歡唱的核心曲目。",
        company: "PART 03 & 04 · 午夜與收尾（3:15）",
        evidence: "剖析伯恩斯整理的五聲音階與弱起拍，解說交叉牽手儀式並連結臺灣〈驪歌〉。",
        proofMetrics: ["大調五聲音階", "弱起拍", "臺灣〈驪歌〉"]
      }
    ],

    caseStudies: [
      {
        id: "case-01",
        code: "PART 01",
        category: "歷史與習俗",
        company: "00:00 – 01:30",
        period: "1 分 30 秒",
        title: "Hogmanay 歷史成因、火祭與 First-footing",
        tags: ["Hogmanay", "長老教會", "1958 年", "火祭", "First-footing"],
        perspectives: {
          ux: {
            metrics: [
              { value: "1:30", label: "開場時長" },
              { value: "1958", label: "聖誕節成公眾假日" },
              { value: "2 習俗", label: "火祭 × First-footing" }
            ],
            par: {
              problem: "為何蘇格蘭跨年 Hogmanay 的盛大程度遠超過聖誕節？",
              action: [
                "說明宗教改革後長老教會壓抑聖誕節、至 1958 年才成公眾假日的脈絡。",
                "介紹節慶能量轉向跨年後延續至今的火祭巡遊與 First-footing 迎福習俗。"
              ],
              result: "90 秒建立清晰文化座標，鋪墊後續街頭與室內音樂場域。"
            }
          },
          business: {
            metrics: [
              { value: "社會機能", label: "慶典音樂誕生背景" },
              { value: "戶外 → 室內", label: "雙場域聲響鋪陳" },
              { value: "精準定調", label: "90 秒因果收斂" }
            ],
            par: {
              problem: "缺乏歷史脈絡，容易把民族音樂簡化為單純觀光符號。",
              action: [
                "濃縮「壓抑聖誕 ➔ 1958 解禁 ➔ 跨年能量爆發」單一主軸。",
                "以火祭（戶外）與 First-footing（室內）預告下段雙場景聽覺對比。"
              ],
              result: "讓音樂賞析緊扣公共狂歡與社群團聚的文化機能。"
            }
          }
        }
      },
      {
        id: "case-02",
        code: "PART 02",
        category: "街頭與舞會",
        company: "01:30 – 03:45",
        period: "2 分 15 秒",
        title: "高地風笛持續低音管 × Ceilidh 傳統舞曲",
        tags: ["高地風笛", "持續低音管", "Ceilidh", "小提琴", "手風琴"],
        perspectives: {
          ux: {
            metrics: [
              { value: "2:15", label: "音檔賞析時長" },
              { value: "2 場景", label: "街頭 × 舞會" },
              { value: "3 樂器", label: "風笛、小提琴、手風琴" }
            ],
            par: {
              problem: "蘇格蘭跨年從戶外遊行到室內舞會，現場聽起來有何差異？",
              action: [
                "播放高地風笛音檔，感受持續低音管劃破冬夜的宏亮穿透力。",
                "接續播放 Ceilidh 舞曲，體驗小提琴與手風琴交織的輕快律動。"
              ],
              result: "用耳朵直接記住街頭磅礴氣勢與室內歡聚節奏的鮮明對比。"
            }
          },
          business: {
            metrics: [
              { value: "Drone", label: "持續低音管聲學共鳴" },
              { value: "弦樂＋簧片", label: "小提琴旋律 × 手風琴和聲" },
              { value: "A/B 對照", label: "穿透音色 vs. 舞曲律動" }
            ],
            par: {
              problem: "同屬蘇格蘭傳統樂器，兩者在發聲結構與節奏功能截然不同。",
              action: [
                "解析高地風笛持續低音管（Drone）如何支撐遠距穿透與穩定共鳴。",
                "拆解 Ceilidh 舞曲中小提琴主旋律與手風琴節奏推進的分工。"
              ],
              result: "建立具體聽覺指標，一聽即能辨識兩種蘇格蘭音樂語彙。"
            }
          }
        }
      },
      {
        id: "case-03",
        code: "PART 03 & 04",
        category: "午夜靈魂與收尾",
        company: "03:45 – 07:00",
        period: "3 分 15 秒",
        title: "《友誼地久天長》剖析 × 連結臺灣〈驪歌〉",
        tags: ["伯恩斯", "Auld Lang Syne", "大調五聲音階", "弱起拍", "交叉牽手", "〈驪歌〉"],
        perspectives: {
          ux: {
            metrics: [
              { value: "2:45", label: "午夜靈魂剖析" },
              { value: "0:30", label: "臺灣〈驪歌〉收尾" },
              { value: "全場共鳴", label: "狂歡轉向溫馨" }
            ],
            par: {
              problem: "為何午夜倒數最高潮，全場會齊聲合唱溫厚的《友誼地久天長》？",
              action: [
                "簡介伯恩斯整理的民謠淵源，解說末段眾人交叉牽手擺動的儀式。",
                "最後 30 秒連結臺灣〈驪歌〉，回味由狂歡轉向溫馨的跨年魅力。"
              ],
              result: "以熟悉旋律收束全場，留下兼具知識與溫度的餘韻。"
            }
          },
          business: {
            metrics: [
              { value: "五聲音階", label: "避開半音、降低走音門檻" },
              { value: "弱起拍", label: "貼合自然呼吸與起唱重心" },
              { value: "肢體同步", label: "交叉牽手強化集體節拍" }
            ],
            par: {
              problem: "一首群眾合唱曲如何讓未受聲樂訓練的大眾都能自然跟唱？",
              action: [
                "剖析大調五聲音階避開半音張力，以及弱起拍順應自然語氣的巧思。",
                "說明末段交叉牽手擺動如何以身體律動凝聚全場節拍與情感。"
              ],
              result: "清楚呈現樂理結構如何服務全民合唱功能，並自然銜接〈驪歌〉。"
            }
          }
        }
      }
    ],

    experiences: [
      {
        id: "exp-01",
        company: "01. 歷史與習俗",
        role: "Hogmanay 歷史成因、火祭傳統與 First-footing",
        period: "00:00 – 01:30 · 1 分 30 秒",
        location: "簡報導覽",
        domain: "歷史與習俗",
        domainDetail: "開場破題：建立文化座標",
        achievements: [
          "說明長老教會壓抑聖誕節至 1958 年的背景，介紹火祭與 First-footing 迎福習俗。"
        ]
      },
      {
        id: "exp-02",
        company: "02. 街頭與舞會",
        role: "高地風笛（持續低音管）與 Ceilidh 傳統舞曲音檔賞析",
        period: "01:30 – 03:45 · 2 分 15 秒",
        location: "音檔賞析",
        domain: "街頭與舞會",
        domainDetail: "音樂核心一：戶外與室內聽覺對比",
        achievements: [
          "播放高地風笛持續低音管與 Ceilidh 小提琴、手風琴舞曲精華音檔。"
        ]
      },
      {
        id: "exp-03",
        company: "03. 午夜靈魂",
        role: "《友誼地久天長》五聲音階、弱起拍與合唱儀式解析",
        period: "03:45 – 06:30 · 2 分 45 秒",
        location: "樂理與儀式",
        domain: "午夜靈魂",
        domainDetail: "音樂核心二：全民跟唱機制與交叉牽手",
        achievements: [
          "剖析伯恩斯整理的五聲音階與弱起拍設計，解說末段交叉牽手合唱儀式。"
        ]
      },
      {
        id: "exp-04",
        company: "04. 總結與收尾",
        role: "連結臺灣〈驪歌〉，回顧蘇格蘭跨年音樂文化",
        period: "06:30 – 07:00 · 30 秒",
        location: "跨文化收束",
        domain: "總結與收尾",
        domainDetail: "情感收束：由狂歡轉向溫馨",
        achievements: [
          "對照臺灣〈驪歌〉，總結蘇格蘭跨年文化魅力並準時於 7 分鐘收尾。"
        ]
      }
    ],

    skillGroups: [
      {
        id: "sk-01",
        code: "01",
        category: "歷史敘事與視覺簡報",
        tools: ["Hogmanay", "長老教會", "1958 年", "火祭", "First-footing"],
        appliedAt: ["01. 歷史與習俗（1:30）"],
        evidence: "以精簡時間軸與影像，90 秒快速建立蘇格蘭跨年文化脈絡。"
      },
      {
        id: "sk-02",
        code: "02",
        category: "現場音檔導聆對比",
        tools: ["高地風笛", "持續低音管", "Ceilidh 舞曲", "小提琴", "手風琴"],
        appliedAt: ["02. 街頭與舞會（2:15）"],
        evidence: "透過教室音響播放精華音檔，先給聆聽關鍵字再對比聲響張力。"
      },
      {
        id: "sk-03",
        code: "03",
        category: "樂理圖解與文化連結",
        tools: ["Auld Lang Syne", "伯恩斯", "大調五聲音階", "弱起拍", "交叉牽手", "〈驪歌〉"],
        appliedAt: ["03. 午夜靈魂（2:45）", "04. 總結（0:30）"],
        evidence: "圖解五聲音階與弱起拍進拍點，最後連結臺灣〈驪歌〉收束全場。"
      }
    ],

    education: [
      {
        school: "主講／主演出者：余秉錡",
        degree: "日音四甲｜學號 A112054001",
        period: "協助演出人員：無"
      },
      {
        school: "報名類別：專題介紹",
        degree: "世界各地的新年慶祝活動與相關音樂文化",
        period: "12/23（三）共 7 分鐘"
      }
    ],

    certifications: [
      {
        issuer: "視聽設備",
        name: "投影設備 ＆ 麥克風",
        credentialId: "簡報與口說主講",
        year: "必備"
      },
      {
        issuer: "音響設備",
        name: "教室音響／音檔播放設備",
        credentialId: "自備簡報與音檔隨身碟／筆電",
        year: "必備"
      },
      {
        issuer: "樂器確認",
        name: "不需使用鋼琴",
        credentialId: "純簡報與音檔賞析",
        year: "免配置"
      }
    ],

    faqs: [
      {
        code: "Q1",
        interviewer: "歷史提問",
        topic: "跨年成因",
        question: "為何蘇格蘭跨年 Hogmanay 比聖誕節更盛大？",
        answer:
          "宗教改革後長老教會長期壓抑聖誕節，直到 1958 年才列為公眾假日。數百年的歲末慶祝能量全面轉往跨年，孕育出火祭與 First-footing 等傳統。"
      },
      {
        code: "Q2",
        interviewer: "音樂提問",
        topic: "跟唱機制",
        question: "《友誼地久天長》為何特別適合群眾大合唱？",
        answer:
          "大調五聲音階避開容易走音的半音，弱起拍貼合自然呼吸與語氣，讓一般大眾無門檻跟唱，並在末段交叉牽手把現場氣氛凝聚到最高點。"
      },
      {
        code: "Q3",
        interviewer: "場控確認",
        topic: "器材與控時",
        question: "需要鋼琴或協演人員嗎？器材怎麼準備？",
        answer:
          "個人專題主講，無協演人員、不需鋼琴。僅需投影設備、麥克風與教室音響，簡報與剪輯好的音檔將以隨身碟與筆電雙備份，準時 7 分鐘完成。"
      }
    ]
  };

  window.RESUME_DATA = Object.freeze(PROPOSAL_DATA);
})();
