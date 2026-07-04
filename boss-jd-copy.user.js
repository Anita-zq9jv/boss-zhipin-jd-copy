// ==UserScript==
// @name         BOSS直聘独立详情页一键复制
// @namespace    http://tampermonkey.net/
// @version      1.5
// @description  精准抓取岗位、薪资、完整JD、公司信息、招聘HR全量信息
// @author       Zhixing
// @match        https://www.zhipin.com/job_detail/*
// @grant        GM_setClipboard
// ==/UserScript==

(function() {
    'use strict';

    const checkTimer = setInterval(() => {
        if (document.getElementById('copy-jd-btn-v2')) return;
        const pageReady = document.querySelector('.job-banner') || document.querySelector('.sider-company') || document.querySelector('.job-sec');
        if (!pageReady) return;

        // 创建按钮
        const btn = document.createElement('button');
        btn.id = 'copy-jd-btn-v2';
        btn.innerText = '📋 复制完整岗位信息给AI';
        btn.style.cssText = `
            position: fixed;
            top: 180px;
            right: 30px;
            z-index: 999999;
            padding: 14px 24px;
            background: #00c26f;
            color: #fff;
            border: none;
            border-radius: 8px;
            cursor: pointer;
            font-weight: bold;
            box-shadow: 0 4px 16px rgba(0,194,111,0.4);
            font-size: 14px;
            transition: all 0.3s ease;
        `;
        btn.onmouseenter = () => {
            btn.style.transform = 'translateY(-2px)';
            btn.style.boxShadow = '0 6px 20px rgba(0,194,111,0.5)';
        };
        btn.onmouseleave = () => {
            btn.style.transform = 'translateY(0)';
            btn.style.boxShadow = '0 4px 16px rgba(0,194,111,0.4)';
        };

        btn.onclick = () => {
            // ========== 1. 岗位名称 ==========
            const titleEl = document.querySelector('.job-banner .name') || document.querySelector('h1.name') || document.querySelector('.name');
            let jobTitle = '未知岗位';
            if (titleEl) {
                const titleClone = titleEl.cloneNode(true);
                const salaryChild = titleClone.querySelector('.salary');
                if (salaryChild) salaryChild.remove();
                jobTitle = titleClone.innerText.trim();
            }

            // ========== 2. 薪资 ==========
            const salary = document.querySelector('.salary')?.innerText.trim() || '薪资未明';

            // ========== 3. 岗位基础信息 ==========
            const metaEl = document.querySelector('.job-banner p') || document.querySelector('.info-primary p') || document.querySelector('.job-meta');
            const jobMeta = metaEl?.innerText.trim().replace(/\s+/g, ' · ') || '信息未获取';

            // ========== 4. 职位描述 ==========
            let jdText = '未能获取到职位描述';
            let jdElement = document.querySelector('.job-sec-text') 
                || document.querySelector('.job-sec .text') 
                || document.querySelector('.job-detail .text')
                || document.querySelector('.detail-content .text');
            if (!jdElement) {
                const titleList = Array.from(document.querySelectorAll('h3, .job-sec-title, .title'));
                const jdTitle = titleList.find(el => el.innerText.trim() === '职位描述');
                if (jdTitle && jdTitle.nextElementSibling) {
                    jdElement = jdTitle.nextElementSibling;
                }
            }
            if (jdElement) jdText = jdElement.innerText.trim();

            // ========== 5. 招聘HR信息（精准修复：过滤活跃状态） ==========
            let hrName = '未知HR';
            let hrPosition = '职位未获取';
            let hrCompName = ''; // HR卡片中的公司名，用于兜底
            let hrCard = null;

            // 定位HR卡片（多层兜底）
            const hrSelectors = ['.job-boss','.boss-info','.info-boss','.recruiter-card','.job-recruiter','.boss-card','.job-boss-info'];
            for (const sel of hrSelectors) {
                const el = document.querySelector(sel);
                if (el) { hrCard = el; break; }
            }
            if (!hrCard) {
                const competeTitle = Array.from(document.querySelectorAll('h3, .title, .job-sec-title'))
                    .find(el => el.innerText.trim() === '竞争力分析');
                if (competeTitle) {
                    const competeSection = competeTitle.closest('.job-sec, section, .job-box-item, div');
                    if (competeSection?.previousElementSibling) hrCard = competeSection.previousElementSibling;
                }
            }

            // 从HR卡片提取信息
            if (hrCard) {
                // 提取HR姓名：优先找加粗/标题元素，排除活跃状态标签
                const nameCandidates = hrCard.querySelectorAll('h3, h4, .name, .boss-name, strong');
                for (const el of nameCandidates) {
                    const text = el.innerText.trim();
                    if (text && !['今日活跃','刚刚活跃','在线'].includes(text)) {
                        hrName = text;
                        break;
                    }
                }

                // 提取HR职位+公司名：找包含「·」的行，过滤活跃状态
                const allP = hrCard.querySelectorAll('p');
                for (const p of allP) {
                    const text = p.innerText.trim();
                    // 匹配「公司名 · HR」格式，排除活跃状态文本
                    if (text.includes('·') && !text.includes('活跃') && !text.includes('在线')) {
                        const parts = text.split('·').map(s => s.trim());
                        hrCompName = parts[0];
                        hrPosition = parts.slice(1).join('·');
                        break;
                    }
                }
            }
            const hrFullInfo = `${hrName} · ${hrPosition}`;

            // ========== 6. 公司信息（双源提取：右侧卡片优先 + HR卡片兜底） ==========
            const compCard = document.querySelector('.sider-company') || document.querySelector('.company-card');
            let compName = '未知公司';

            // 方案1：右侧公司卡片提取（最高优先级）
            if (compCard) {
                // 遍历所有a标签，排除按钮，第一个有效文本就是公司名
                const allLinks = compCard.querySelectorAll('a');
                for (const link of allLinks) {
                    const text = link.innerText.trim();
                    // 排除按钮类文本，长度大于2且不含「查看」
                    if (text && text.length >= 2 && !text.includes('查看') && !text.includes('全部职位')) {
                        compName = text;
                        break;
                    }
                }

                // 兜底：找非链接的纯文本公司名
                if (compName === '未知公司') {
                    const textNodes = Array.from(compCard.childNodes).filter(node => 
                        node.nodeType === 3 && node.textContent.trim().length >= 2
                    );
                    if (textNodes.length) compName = textNodes[0].textContent.trim();
                }
            }

            // 方案2：HR卡片中的公司名兜底（第二优先级，对应截图场景）
            if (compName === '未知公司' && hrCompName) {
                compName = hrCompName;
            }

            // 方案3：顶部banner公司链接兜底
            if (compName === '未知公司') {
                const topCompLink = document.querySelector('.job-banner a[href*="/gongsi/"]') || document.querySelector('a[href*="/gongsi/"]');
                if (topCompLink) compName = topCompLink.innerText.trim();
            }

            // 提取公司详情（融资/规模/行业）
            let compDetails = '';
            if (compCard) {
                const invalidTexts = ['公司基本信息', '工商信息', '公司介绍', ''];
                compDetails = Array.from(compCard.querySelectorAll('p'))
                    .map(p => p.innerText.trim())
                    .filter(text => !invalidTexts.includes(text))
                    .join(' | ');
            }
            const compInfo = compDetails ? `${compName}（${compDetails}）` : compName;

            // ========== 最终格式化 ==========
            const textToCopy = `【公司基本信息】：${compInfo}
【招聘HR】：${hrFullInfo}
【岗位名称】：${jobTitle}
【薪资待遇】：${salary}
【岗位基础信息】：${jobMeta}

【职位描述】：
${jdText}
`;

            GM_setClipboard(textToCopy);
            btn.innerText = '✅ 已成功精准复制！';
            btn.style.background = '#1890ff';
            setTimeout(() => {
                btn.innerText = '📋 复制完整岗位信息给AI';
                btn.style.background = '#00c26f';
            }, 2000);
        };

        document.body.appendChild(btn);
    }, 1000);
})();
