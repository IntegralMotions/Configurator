import type { ReadDeviceMessage, WriteSettingsRequest, WriteSetting } from "./types"

export const READ_DEVICE_REQUEST: ReadDeviceMessage = {
    msgType: "request",
    opCode: "read.device",
    payload: null,
}

// Firmware selects the payload decoder as it reads the envelope: preserve this order.
export const READ_LOGS_REQUEST = {
    msgType: 'request',
    opCode: 'read.logs',
    payload: null,
} as const

export const createWriteSettingsRequest = (values: WriteSetting[]): WriteSettingsRequest => ({
    msgType: "request",
    opCode: "write.settings",
    payload: {
        values,
    },
})
