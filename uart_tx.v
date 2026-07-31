// ============================================================
// UART Transmitter — 8N1 framing (1 start, 8 data, 1 stop),
// configurable baud-rate generator
// Portfolio project: "UART Transmitter" (Hard)
// ============================================================
// Design decision: every state transition is gated behind a
// single `baud_tick` pulse instead of counting raw clock cycles
// inside the FSM — cleanly separates timing from logic, the
// same pattern used in SPI and I2C.
// ============================================================

module uart_tx #(
    parameter CLK_FREQ = 50_000_000,
    parameter BAUD     = 115_200
) (
    input  wire       clk,
    input  wire       rst_n,
    input  wire        send,
    input  wire [7:0]  data_in,
    output reg          tx,
    output wire         busy
);
    localparam BAUD_DIV = CLK_FREQ / BAUD;
    localparam IDLE=2'd0, DATA=2'd1, STOP=2'd2;

    reg [$clog2(BAUD_DIV)-1:0] baud_cnt;
    reg                        baud_tick;
    reg [1:0]                  state;
    reg [7:0]                  shift_reg;
    reg [2:0]                  bit_cnt;

    assign busy = (state != IDLE);

    // Baud rate generator
    always @(posedge clk or negedge rst_n) begin
        if (!rst_n) baud_cnt <= 0;
        else if (baud_cnt == BAUD_DIV-1) baud_cnt <= 0;
        else baud_cnt <= baud_cnt + 1;
    end
    always @(*) baud_tick = (baud_cnt == BAUD_DIV-1);

    // Transmit FSM -- gated entirely behind baud_tick
    always @(posedge clk or negedge rst_n) begin
        if (!rst_n) begin state <= IDLE; tx <= 1'b1; end
        else if (baud_tick) begin
            case (state)
                IDLE: if (send) begin
                    shift_reg <= data_in; tx <= 1'b0;
                    bit_cnt <= 0; state <= DATA;
                end
                DATA: begin
                    tx <= shift_reg[0];
                    shift_reg <= shift_reg >> 1;
                    if (bit_cnt == 7) state <= STOP;
                    else bit_cnt <= bit_cnt + 1;
                end
                STOP: begin tx <= 1'b1; state <= IDLE; end
                default: state <= IDLE;
            endcase
        end
    end
endmodule


// ------------------------------------------------------------
// Self-checking loopback testbench: reconstructs the sent byte
// from the tx line and compares it to what was requested.
// ------------------------------------------------------------
module tb_uart_tx;
    localparam CLK_FREQ = 50_000_000;
    localparam BAUD     = 115_200;
    localparam BAUD_DIV = CLK_FREQ / BAUD;

    reg clk = 0, rst_n = 0, send = 0;
    reg [7:0] data_in;
    wire tx, busy;

    uart_tx #(.CLK_FREQ(CLK_FREQ), .BAUD(BAUD)) dut (
        .clk(clk), .rst_n(rst_n), .send(send), .data_in(data_in), .tx(tx), .busy(busy)
    );

    always #10 clk = ~clk; // 50 MHz

    reg [7:0] rx_shift;
    integer   i;

    task send_and_check(input [7:0] byte_to_send);
        begin
            data_in = byte_to_send;
            @(posedge clk); send = 1;
            @(posedge clk);
            while (dut.state !== 2'd1) @(posedge clk); // wait, in lockstep with clk, for DATA state
            send = 0;
            // We're on the same edge DATA was entered: tx currently holds the start bit.

            repeat (BAUD_DIV) @(posedge clk); // land on the window where bit0 is valid

            for (i = 0; i < 8; i = i + 1) begin
                rx_shift[i] = tx;               // sample this bit's window
                if (i < 7) repeat (BAUD_DIV) @(posedge clk); // advance to next bit's window
            end

            if (rx_shift !== byte_to_send)
                $display("FAIL: sent=%0h received=%0h", byte_to_send, rx_shift);
            else
                $display("PASS: sent=%0h received=%0h", byte_to_send, rx_shift);

            repeat (BAUD_DIV) @(posedge clk); // let the stop bit clear before the next call
        end
    endtask

    initial begin
        rst_n = 0; #45 rst_n = 1;
        send_and_check(8'h41); // 'A'
        send_and_check(8'hFF);
        send_and_check(8'h00);
        $finish;
    end
endmodule
