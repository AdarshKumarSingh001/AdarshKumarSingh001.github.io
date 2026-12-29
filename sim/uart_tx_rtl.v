`timescale 1ns/1ps
// ============================================================
// UART Transmitter (8N1) — Synthesizable RTL
// Simulate: iverilog -o uart.out uart_tx_rtl.v uart_tx_tb.v && vvp uart.out
// ============================================================
module uart_tx #(
    parameter CLK_FREQ = 50_000_000,
    parameter BAUD     = 115_200
) (
    input  wire       clk,
    input  wire       rst_n,
    input  wire       send,
    input  wire [7:0] data_in,
    output reg        tx,
    output wire       busy
);
    localparam BAUD_DIV = CLK_FREQ / BAUD;
    localparam IDLE=2'd0, DATA=2'd1, STOP=2'd2;

    reg [$clog2(BAUD_DIV)-1:0] baud_cnt;
    wire                       baud_tick;
    reg [1:0]                  state;
    reg [7:0]                  shift_reg;
    reg [2:0]                  bit_cnt;

    assign busy      = (state != IDLE);
    assign baud_tick = (baud_cnt == BAUD_DIV - 1);

    always @(posedge clk or negedge rst_n) begin
        if (!rst_n) baud_cnt <= 0;
        else if (baud_tick) baud_cnt <= 0;
        else baud_cnt <= baud_cnt + 1;
    end

    always @(posedge clk or negedge rst_n) begin
        if (!rst_n) begin
            state <= IDLE; tx <= 1'b1; bit_cnt <= 0; shift_reg <= 8'h00;
        end else if (baud_tick) begin
            case (state)
                IDLE: if (send) begin
                    shift_reg <= data_in; tx <= 1'b0; // start bit
                    bit_cnt <= 0; state <= DATA;
                end
                DATA: begin
                    tx <= shift_reg[0];
                    shift_reg <= shift_reg >> 1;
                    if (bit_cnt == 3'd7) state <= STOP;
                    else bit_cnt <= bit_cnt + 1;
                end
                STOP: begin
                    tx <= 1'b1; // stop bit
                    state <= IDLE;
                end
                default: state <= IDLE;
            endcase
        end
    end
endmodule
