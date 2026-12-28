# 高等数学（第五章）课后智慧实践：定积分与黎曼和交互可视化实验平台

## 一、项目简介

本项目对应《高等数学（第五章）课后智慧实践》，完整覆盖本章全部两个实验题目：
- **实验一：定积分与黎曼和的逼近可视化实验**（结合药代动力学血药浓度 AUC、康复等速肌力累积、运动耗氧量 VO₂ 等生物医学背景）
- **实验二：曲边梯形面积与正负抵消的交互实验**（结合表面肌电 sEMG、脑电 EEG α节律、步态往复速度曲线等生理波形背景）

采用纯原生 **HTML5 + CSS3 + JavaScript（高分屏 Canvas 2D）** 开发，零外部依赖、双击 `index.html` 即可离线运行，同时已部署至 GitHub Pages 支持在线访问。

## 二、文件清单

- `index.html`：交互实验平台主页面（双实验 Tab 切换）
- `style.css`：现代化科研可视化样式表
- `math-engine.js`：安全数学表达式解析器、8 点复合 Gauss-Legendre 高精度数值积分、黎曼和计算与自动过零点检测引擎
- `app.js`：高分屏 Canvas 2D 绘图、黎曼矩形叠加与收敛曲线联动、跨轴正负面积着色与画布端点拖拽交互
- `成品网页链接说明.txt`：在线 GitHub Pages 访问链接与源码仓库地址
- `操作演示视频.mp4`：1 分钟内实机交互演示视频（已 H.264 压缩）

## 三、在线访问地址

- **成品网页链接（GitHub Pages）**：https://yayjacky180-arch.github.io/math-ch5-lab/
- **GitHub 源码仓库**：https://github.com/yayjacky180-arch/math-ch5-lab
