import type { Device, SettingType } from "./settings"

export type MessageOpCode = "read.device" | "write.settings" | "read.logs" | "write.logStream"

export type LogValueType = 'bool' | 'i8' | 'u8' | 'i16' | 'u16' | 'i32' | 'u32' | 'i64' | 'u64' | 'f32' | 'f64'
export type LogEntry = {
    level: number
    timestamp: number
    format: string
    values: [LogValueType, boolean | number | bigint][]
}

export type LogStatus = { state: 'start' | 'end' | 'error', result: number }

export type Message<TPayload> = {
    msgType: "request" | "response" | "event"
    opCode: MessageOpCode
    payload: TPayload
}

export type ReadDeviceMessage = Message<null> & {
    msgType: "request"
    opCode: "read.device"
}

export type ReadDeviceResponse = Message<Device> & {
    msgType: "response"
    opCode: "read.device"
}

export type WriteSetting = {
    address: number
    type: SettingType
    value: {
        value: boolean | number
    }
}

export type WriteSettingsRequest = Message<{ values: WriteSetting[] }> & {
    msgType: "request"
    opCode: "write.settings"
}

export type WriteSettingsResponse = Message<{
    values: Array<{
        address: number
        success: boolean
        errorMessage?: string
    }>
}> & {
    msgType: "response"
    opCode: "write.settings"
}

export type WriteSettingsResultEntry = WriteSettingsResponse["payload"]["values"][number]
