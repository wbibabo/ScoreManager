import { BrowserWindow, screen } from "electron";
import { join } from "path";
import { is } from "@electron-toolkit/utils";

export function FloatScreen(parent?: BrowserWindow): BrowserWindow{
    const win: BrowserWindow = new BrowserWindow({
        width: 85,
        height: 60,
        type: 'toolbar',
        frame: false,
        transparent: true,
        alwaysOnTop: true,
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false,
            devTools: false
        },
        resizable: false,
        parent: parent||undefined
    })
    const top: number = screen.getPrimaryDisplay().workAreaSize.height-160;
    const left: number = screen.getPrimaryDisplay().workAreaSize.width-160;
    win.setPosition(left,top)
    if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
        win.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/FloatButton.html`)
    } else {
        win.loadFile(join(__dirname, '../renderer/FloatButton.html'))
    }
    win.once('ready-to-show',()=>{
        win.show()
    })
    win.on('close',()=>{
        win.destroy()
    })
    return win;
}