@echo off
rem Mo man hinh game trong cua so rieng (khong thanh dia chi), cao het man hinh de hinh net nhat.
rem Cac co --disable-* giup game van chay muot khi cua so bi che khuat.
rem --autoplay-policy cho phep phat giong doc va nhac nen ma khong can bam.
start "" msedge --app=http://localhost:3000 --window-size=640,1080 --window-position=0,0 --user-data-dir="%TEMP%\aoca-screen" --disable-features=CalculateNativeWinOcclusion --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows --autoplay-policy=no-user-gesture-required
